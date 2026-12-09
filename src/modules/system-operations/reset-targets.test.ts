import { describe, expect, it } from "vitest";
import {
  createResetHandler,
  MemoryResetGateway,
  type ResetRuntimeEnvironment,
  type ResetSeedProfile,
} from "./index";
import { validResetRequest, validTestResetEnvironment } from "./reset-test-fixtures";

describe("reset state target and stack identity isolation", () => {
  it("AC-UMUM.01 AC-UMUM.03 rejects mismatched DB, Auth, bucket targets, and stack identity before any mutation", async () => {
    let executed = false;

    const mismatchedConfigs: readonly Partial<ResetRuntimeEnvironment>[] = [
      { databaseUrl: "postgresql://app_runtime:runtime-secret@127.0.0.1:54322/postgres" },
      {
        databaseMigrationUrl: "postgresql://app_migrator:migrator-secret@127.0.0.1:54322/postgres",
      },
      { databaseMigrationUrl: "postgresql://app_migrator:migrator-secret@127.0.0.1:55322/other" },
      { databaseMigrationUrl: "postgresql://app_runtime:migrator-secret@127.0.0.1:55322/postgres" },
      {
        databaseMigrationUrl: "postgresql://app_migrator:runtime-secret@127.0.0.1:55322/postgres",
      },
      {
        resetControlDatabaseUrl:
          "postgresql://app_reset_control:control-secret@127.0.0.1:54322/postgres",
      },
      {
        resetControlDatabaseUrl:
          "postgresql://app_migrator:control-secret@127.0.0.1:55322/postgres",
      },
      { supabaseUrl: "http://127.0.0.1:54321" },
      { supabaseAuthAdminKey: "sb_publishable_test_key" },
      { supabaseAuthAdminKey: "local-only-test-reset-token" },
      { s3Bucket: "arsip-fkg" },
      { s3Endpoint: "http://127.0.0.1:8333" },
      { s3ForcePathStyle: "false" },
      { resetS3AccessKeyId: "nextfkg-test", resetS3SecretAccessKey: "local-only-test-secret" },
      { resetS3AccessKeyId: "nextfkg-work", resetS3SecretAccessKey: "local-only-work-secret" },
      { resetStackId: "" },
      { resetStackId: "next-fkg" },
    ];

    for (const overrides of mismatchedConfigs) {
      const gateway = new MemoryResetGateway({ stackId: "next-fkg-test-local" });

      const handler = createResetHandler({
        readConfig: () => validTestResetEnvironment(overrides),
        gateway,
        executeReset: async () => {
          executed = true;

          return Response.json({ status: "ready", seed: "qa" });
        },
      });

      const response = await handler(validResetRequest());

      expect(response.status).toBe(403);
      expect(gateway.checksRun).toBe(0);
    }

    const liveMismatchCases = [
      new MemoryResetGateway({ stackId: "different-test-stack" }),
      new MemoryResetGateway({ controlStateMissing: true }),
      new MemoryResetGateway({ stackId: "next-fkg-test-local", databaseMismatch: true }),
      new MemoryResetGateway({ stackId: "next-fkg-test-local", authMismatch: true }),
      new MemoryResetGateway({ stackId: "next-fkg-test-local", storageMismatch: true }),
    ];

    for (const gateway of liveMismatchCases) {
      const handler = createResetHandler({
        readConfig: () => validTestResetEnvironment(),
        gateway,
        executeReset: async () => {
          executed = true;

          return Response.json({ status: "ready", seed: "qa" });
        },
      });

      const response = await handler(validResetRequest());

      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "FORBIDDEN" },
      });
    }

    expect(executed).toBe(false);
  });

  it("AC-UMUM.03 returns 503 with safe phase and retry guidance when verification dependencies are unavailable", async () => {
    let executed = false;

    const unavailableCases = [
      {
        gateway: new MemoryResetGateway({
          stackId: "next-fkg-test-local",
          unavailableTarget: "database",
        }),
        expectedPhase: "database",
      },
      {
        gateway: new MemoryResetGateway({
          stackId: "next-fkg-test-local",
          unavailableTarget: "auth",
        }),
        expectedPhase: "auth",
      },
      {
        gateway: new MemoryResetGateway({
          stackId: "next-fkg-test-local",
          unavailableTarget: "storage",
        }),
        expectedPhase: "storage",
      },
    ] as const;

    for (const testCase of unavailableCases) {
      const handler = createResetHandler({
        readConfig: () => validTestResetEnvironment(),
        gateway: testCase.gateway,
        executeReset: async () => {
          executed = true;

          return Response.json({ status: "ready", seed: "qa" });
        },
      });

      const response = await handler(validResetRequest());
      const bodyText = await response.text();

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(JSON.parse(bodyText)).toMatchObject({
        error: {
          code: "DEPENDENCY_UNAVAILABLE",
          phase: testCase.expectedPhase,
        },
      });
      expect(JSON.parse(bodyText).error.message).toContain("Ulangi");
      expect(bodyText).not.toContain("control-secret");
      expect(bodyText).not.toContain("local-only-test-reset-token");
    }

    expect(executed).toBe(false);
  });

  it("reaches reset execution only after loopback, omitted or matching origin, token, input, target, and stack identity checks pass", async () => {
    const gateway = new MemoryResetGateway({ stackId: "next-fkg-test-local" });
    const executedSeeds: string[] = [];

    const handler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway,
      executeReset: async (seed: ResetSeedProfile) => {
        executedSeeds.push(seed);

        return Response.json(
          { status: "ready", seed },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    });

    const requestWithoutOrigin = new Request("http://127.0.0.1:3100/admin/reset-state", {
      method: "POST",
      headers: {
        authorization: "Bearer local-only-test-reset-token",
        "content-type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({ seed: "dev" }),
    });

    const response = await handler(requestWithoutOrigin);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ready", seed: "dev" });
    expect(executedSeeds).toEqual(["dev"]);
    expect(gateway.checksRun).toBe(1);
  });
});
