import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import postgres from "postgres";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { GET } from "@/app/health/route";
import { createLiveHealthProbes, createSystemOperationsService } from "@/modules/system-operations";
import { readStackConfiguration } from "@/server/config";
import {
  ensureResetStateTable,
  readResetStateSnapshot,
  type ResetStateSnapshot,
  withResetStateRow,
} from "./health-fixtures";

const configuration = readStackConfiguration("test");
const addressPortSchema = z.object({ port: z.number().int().positive() });

const managedKeys = [
  "APP_ENV",
  "APP_ORIGIN",
  "APP_PORT",
  "ENABLE_RESET_API",
  "DATABASE_URL",
  "RESET_CONTROL_DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_FORCE_PATH_STYLE",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const originalEnvironment = new Map(managedKeys.map((key) => [key, process.env[key]]));

function restoreEnvironment(): void {
  for (const [key, value] of originalEnvironment) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function applyTestRuntimeEnvironment(overrides: Record<string, string | undefined> = {}): void {
  const baseValues = {
    APP_ENV: "test",
    APP_ORIGIN: configuration.appOrigin,
    APP_PORT: configuration.appPort,
    ENABLE_RESET_API: "false",
    DATABASE_URL: configuration.databaseUrl,
    SUPABASE_URL: configuration.supabaseUrl,
    SUPABASE_PUBLISHABLE_KEY: configuration.supabasePublishableKey,
    S3_ENDPOINT: configuration.s3Endpoint,
    S3_REGION: configuration.s3Region,
    S3_FORCE_PATH_STYLE: String(configuration.s3ForcePathStyle),
    S3_BUCKET: configuration.s3Bucket,
    S3_ACCESS_KEY_ID: configuration.s3AccessKeyId,
    S3_SECRET_ACCESS_KEY: configuration.s3SecretAccessKey,
  } satisfies Record<string, string>;

  Object.assign(process.env, baseValues);

  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

async function getUnusedLoopbackPort(): Promise<number> {
  const server = createServer();

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

  const { port } = addressPortSchema.parse(server.address());

  await new Promise<void>((resolve) => server.close(() => resolve()));

  return port;
}

describe("live stack health route and maintenance checks", () => {
  afterEach(() => restoreEnvironment());
  afterAll(() => restoreEnvironment());

  it("AC-DASH-001.03 AC-UMUM.03 reports ready on loopback GET /health and blocks non-loopback hosts", async () => {
    applyTestRuntimeEnvironment({ RESET_CONTROL_DATABASE_URL: undefined });

    const readyResponse = await GET(new Request(`${configuration.appOrigin}/health`));

    expect(readyResponse.status).toBe(200);
    expect(readyResponse.headers.get("cache-control")).toBe("no-store");
    expect(await readyResponse.json()).toEqual({
      status: "ok",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });

    const nonLoopbackResponse = await GET(
      new Request(`${configuration.appOrigin}/health`, {
        headers: { host: "external.example:3100" },
      }),
    );

    expect(nonLoopbackResponse.status).toBe(404);
    expect(nonLoopbackResponse.headers.get("cache-control")).toBe("no-store");
  });

  it("AC-UMUM.03 isolates individual down dependencies on the live test stack", async () => {
    const closedPort = await getUnusedLoopbackPort();

    const dependencyCases = [
      {
        failingKey: "DATABASE_URL",
        failingValue: `postgresql://app_runtime:bad@127.0.0.1:${closedPort}/postgres`,
        expectedDependencies: { postgres: "unavailable", supabaseAuth: "ok", seaweedfs: "ok" },
      },
      {
        failingKey: "SUPABASE_URL",
        failingValue: `http://127.0.0.1:${closedPort}`,
        expectedDependencies: { postgres: "ok", supabaseAuth: "unavailable", seaweedfs: "ok" },
      },
      {
        failingKey: "S3_ENDPOINT",
        failingValue: `http://127.0.0.1:${closedPort}`,
        expectedDependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "unavailable" },
      },
    ] as const;

    for (const testCase of dependencyCases) {
      applyTestRuntimeEnvironment({
        RESET_CONTROL_DATABASE_URL: undefined,
        [testCase.failingKey]: testCase.failingValue,
      });

      const response = await GET(new Request(`${configuration.appOrigin}/health`));
      const bodyText = await response.text();

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(JSON.parse(bodyText)).toEqual({
        status: "unavailable",
        dependencies: testCase.expectedDependencies,
      });
      expect(bodyText).not.toContain(String(closedPort));
    }
  });

  it("AC-UMUM.03 reports maintenance from ops.reset_state and verifies post-reset readiness", async () => {
    const bootstrapUrl = process.env.DATABASE_BOOTSTRAP_URL;

    if (!bootstrapUrl) {
      throw new Error("DATABASE_BOOTSTRAP_URL is required for test stack health tests.");
    }

    await withResetStateRow(bootstrapUrl, async (adminSql) => {
      applyTestRuntimeEnvironment({ RESET_CONTROL_DATABASE_URL: bootstrapUrl });

      const service = createSystemOperationsService(createLiveHealthProbes());
      const duringResetResponse = await GET(new Request(`${configuration.appOrigin}/health`));

      expect(duringResetResponse.status).toBe(503);
      expect(await duringResetResponse.json()).toEqual({
        status: "unavailable",
        reason: "maintenance",
        dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
      });
      expect(await service.probeDependencies()).toMatchObject({ ready: false, httpStatus: 503 });

      await adminSql`UPDATE ops.reset_state SET maintenance = false, phase = 'idle' WHERE id = 1`;

      const postResetReadiness = await service.probeDependencies();
      const postResetResponse = await GET(new Request(`${configuration.appOrigin}/health`));

      expect(postResetReadiness).toEqual({
        ready: true,
        httpStatus: 200,
        body: {
          status: "ok",
          dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
        },
      });
      expect(postResetResponse.status).toBe(200);

      await adminSql`DELETE FROM ops.reset_state WHERE id = 1`;

      const missingStateResponse = await GET(new Request(`${configuration.appOrigin}/health`));

      expect(missingStateResponse.status).toBe(503);
      expect(await missingStateResponse.json()).toEqual({
        status: "unavailable",
        dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
      });
    });
  });

  it("AC-UMUM.03 preserves an existing ops.reset_state row after exercising the missing-row scenario", async () => {
    const bootstrapUrl = process.env.DATABASE_BOOTSTRAP_URL;

    if (!bootstrapUrl) {
      throw new Error("DATABASE_BOOTSTRAP_URL is required for test stack health tests.");
    }

    const adminSql = postgres(bootstrapUrl, { max: 1 });
    const tableState = await ensureResetStateTable(adminSql);

    const originalRow: ResetStateSnapshot = {
      stack_id: `existing-stack-${randomUUID()}`,
      maintenance: false,
      seed_profile: "dev",
      phase: "idle",
      updated_at: "2026-12-01T00:00:00.000Z",
    };

    let insertedFixtureRow = false;

    try {
      const preExisting = await readResetStateSnapshot(adminSql);

      const expectedRow = preExisting ?? originalRow;

      if (!preExisting) {
        await adminSql`
          INSERT INTO ops.reset_state (id, stack_id, maintenance, seed_profile, phase, updated_at)
          VALUES (
            1,
            ${expectedRow.stack_id},
            ${expectedRow.maintenance},
            ${expectedRow.seed_profile},
            ${expectedRow.phase},
            ${expectedRow.updated_at}::text::timestamptz
          )
        `;
        insertedFixtureRow = true;
      }

      await withResetStateRow(bootstrapUrl, async (txSql) => {
        applyTestRuntimeEnvironment({ RESET_CONTROL_DATABASE_URL: bootstrapUrl });

        await txSql`DELETE FROM ops.reset_state WHERE id = 1`;

        const missingStateResponse = await GET(new Request(`${configuration.appOrigin}/health`));

        expect(missingStateResponse.status).toBe(503);
      });

      const restoredRow = await readResetStateSnapshot(adminSql);

      expect(restoredRow).toBeDefined();

      if (!restoredRow) {
        return;
      }

      expect(restoredRow.stack_id).toBe(expectedRow.stack_id);
      expect(restoredRow.maintenance).toBe(expectedRow.maintenance);
      expect(restoredRow.seed_profile).toBe(expectedRow.seed_profile);
      expect(restoredRow.phase).toBe(expectedRow.phase);
      expect(new Date(restoredRow.updated_at).toISOString()).toBe(
        new Date(expectedRow.updated_at).toISOString(),
      );
    } finally {
      if (tableState.createdTable) {
        await adminSql`DROP TABLE IF EXISTS ops.reset_state`;
      } else if (insertedFixtureRow) {
        await adminSql`
          DELETE FROM ops.reset_state WHERE id = 1 AND stack_id = ${originalRow.stack_id}
        `;
      }

      if (tableState.createdSchema) {
        await adminSql`DROP SCHEMA IF EXISTS ops`;
      }

      await adminSql.end({ timeout: 5 });
    }
  });
});
