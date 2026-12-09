import postgres from "postgres";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createLiveResetGateway, createResetHandler } from "@/modules/system-operations";
import { readResetEnvironment, readStackConfiguration } from "@/server/config";
import { POST } from "@/server/system/reset-state-handler";
import { readResetStateSnapshot, withResetStateRow } from "./health-fixtures";
import {
  readManifestRoutes,
  restoreControlRow,
  runNextBuild,
  withNextTestPortServer,
} from "./reset-isolation-fixtures";

const configuration = readStackConfiguration("test");

const managedKeys = [
  "APP_ENV",
  "APP_ORIGIN",
  "APP_PORT",
  "ENABLE_RESET_API",
  "DATABASE_URL",
  "DATABASE_MIGRATION_URL",
  "RESET_CONTROL_DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_AUTH_ADMIN_KEY",
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_FORCE_PATH_STYLE",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "RESET_S3_ACCESS_KEY_ID",
  "RESET_S3_SECRET_ACCESS_KEY",
  "RESET_API_TOKEN",
  "RESET_STACK_ID",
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

function requiredEnvValue(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required for live reset isolation stack tests.`);
  }

  return value;
}

function applyResetStackEnvironment(overrides: Record<string, string | undefined> = {}): void {
  const baseValues = {
    APP_ENV: "test",
    APP_ORIGIN: configuration.appOrigin,
    APP_PORT: configuration.appPort,
    ENABLE_RESET_API: "true",
    DATABASE_URL: configuration.databaseUrl,
    DATABASE_MIGRATION_URL: requiredEnvValue("DATABASE_MIGRATION_URL"),
    RESET_CONTROL_DATABASE_URL: requiredEnvValue("RESET_CONTROL_DATABASE_URL"),
    SUPABASE_URL: configuration.supabaseUrl,
    SUPABASE_PUBLISHABLE_KEY: configuration.supabasePublishableKey,
    SUPABASE_AUTH_ADMIN_KEY: requiredEnvValue("SUPABASE_AUTH_ADMIN_KEY"),
    S3_ENDPOINT: configuration.s3Endpoint,
    S3_REGION: configuration.s3Region,
    S3_FORCE_PATH_STYLE: String(configuration.s3ForcePathStyle),
    S3_BUCKET: configuration.s3Bucket,
    S3_ACCESS_KEY_ID: configuration.s3AccessKeyId,
    S3_SECRET_ACCESS_KEY: configuration.s3SecretAccessKey,
    RESET_S3_ACCESS_KEY_ID: requiredEnvValue("RESET_S3_ACCESS_KEY_ID"),
    RESET_S3_SECRET_ACCESS_KEY: requiredEnvValue("RESET_S3_SECRET_ACCESS_KEY"),
    RESET_API_TOKEN: requiredEnvValue("RESET_API_TOKEN"),
    RESET_STACK_ID: requiredEnvValue("RESET_STACK_ID"),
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

describe("live test stack reset isolation", () => {
  afterEach(() => restoreEnvironment());
  afterAll(() => restoreEnvironment());

  it("AC-UMUM.01 AC-UMUM.03 verifies live DB, Auth, S3, least-privilege role, and ops.reset_state stack identity before mutation", async () => {
    const bootstrapUrl = requiredEnvValue("DATABASE_BOOTSTRAP_URL");
    const stackId = requiredEnvValue("RESET_STACK_ID");
    const adminSql = postgres(bootstrapUrl, { max: 1 });
    const previousRow = await readResetStateSnapshot(adminSql);

    await adminSql.end({ timeout: 5 });

    try {
      await withResetStateRow(bootstrapUrl, async (txSql) => {
        await txSql`UPDATE ops.reset_state SET stack_id = ${stackId}, maintenance = false, phase = 'idle' WHERE id = 1`;

        const resetControlSql = postgres(requiredEnvValue("RESET_CONTROL_DATABASE_URL"), {
          max: 1,
        });

        try {
          const controlRows = await resetControlSql<{ stack_id: string }[]>`
            SELECT stack_id FROM ops.reset_state WHERE id = 1
          `;

          expect(controlRows).toEqual([{ stack_id: stackId }]);

          await expect(resetControlSql`SELECT id FROM academic.profiles LIMIT 1`).rejects.toThrow(
            /permission denied/i,
          );
        } finally {
          await resetControlSql.end({ timeout: 5 });
        }

        applyResetStackEnvironment();

        let executed = false;

        const handler = createResetHandler({
          readConfig: readResetEnvironment,
          gateway: createLiveResetGateway(),
          executeReset: async (seed) => {
            executed = true;

            return Response.json({ status: "ready", seed });
          },
        });

        const validResponse = await handler(
          new Request(`${configuration.appOrigin}/admin/reset-state`, {
            method: "POST",
            headers: {
              authorization: `Bearer ${requiredEnvValue("RESET_API_TOKEN")}`,
              "content-type": "application/json",
              origin: configuration.appOrigin,
            },
            body: JSON.stringify({ seed: "qa" }),
          }),
        );

        expect(validResponse.status).toBe(200);
        expect(executed).toBe(true);

        executed = false;
        await txSql`UPDATE ops.reset_state SET stack_id = 'other-test-stack' WHERE id = 1`;

        const mismatchResponse = await POST(
          new Request(`${configuration.appOrigin}/admin/reset-state`, {
            method: "POST",
            headers: {
              authorization: `Bearer ${requiredEnvValue("RESET_API_TOKEN")}`,
              "content-type": "application/json",
              origin: configuration.appOrigin,
            },
            body: JSON.stringify({ seed: "qa" }),
          }),
        );

        expect(mismatchResponse.status).toBe(403);
        expect(executed).toBe(false);
      });
    } finally {
      await restoreControlRow(bootstrapUrl, previousRow);
    }
  });

  it("AC-UMUM.01 serves 404 on regular production/local builds and isolates POST /admin/reset-state on the dedicated test build", async () => {
    const token = requiredEnvValue("RESET_API_TOKEN");

    runNextBuild({ APP_ENV: "production", ENABLE_RESET_API: "false" });
    expect(await readManifestRoutes(".next")).not.toContain("/admin/reset-state");

    await withNextTestPortServer(
      ".next",
      { APP_ENV: "production", ENABLE_RESET_API: "false" },
      async (origin) => {
        const response = await fetch(new URL("/admin/reset-state", origin), {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            origin,
          },
          body: JSON.stringify({ seed: "qa" }),
        });

        expect(response.status).toBe(404);
      },
    );

    runNextBuild({ APP_ENV: "test", ENABLE_RESET_API: "true" });
    expect(await readManifestRoutes(".next-test")).toContain("/admin/reset-state");

    await withNextTestPortServer(
      ".next-test",
      {
        APP_ENV: "test",
        ENABLE_RESET_API: "true",
        APP_ORIGIN: configuration.appOrigin,
        APP_PORT: configuration.appPort,
      },
      async (origin) => {
        const badOriginResponse = await fetch(new URL("/admin/reset-state", origin), {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            origin: "http://127.0.0.1:3000",
          },
          body: JSON.stringify({ seed: "qa" }),
        });

        expect(badOriginResponse.status).toBe(403);

        const badTokenResponse = await fetch(new URL("/admin/reset-state", origin), {
          method: "POST",
          headers: {
            authorization: "Bearer invalid-token",
            "content-type": "application/json",
            origin,
          },
          body: JSON.stringify({ seed: "qa" }),
        });

        expect(badTokenResponse.status).toBe(401);

        const badSeedResponse = await fetch(new URL("/admin/reset-state", origin), {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            origin,
          },
          body: JSON.stringify({ seed: "prod" }),
        });

        expect(badSeedResponse.status).toBe(400);

        const verifiedBoundaryResponse = await fetch(new URL("/admin/reset-state", origin), {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            origin,
          },
          body: JSON.stringify({ seed: "qa" }),
        });

        expect(verifiedBoundaryResponse.status).toBe(503);
        await expect(verifiedBoundaryResponse.json()).resolves.toMatchObject({
          error: { code: "DEPENDENCY_UNAVAILABLE", phase: "database" },
        });
      },
    );

    runNextBuild({ APP_ENV: "local", ENABLE_RESET_API: "false" });
    expect(await readManifestRoutes(".next")).not.toContain("/admin/reset-state");
  }, 120_000);
});
