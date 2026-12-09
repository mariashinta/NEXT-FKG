import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { stopArchiveReconciler } from "@/server/archive";
import { readStackConfiguration } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import { applicationWorkGate } from "@/server/system/work-gate";
import {
  applyLiveResetTestEnvironment,
  captureManagedTestEnvironment,
  listLiveTestBucketKeys,
  polluteLiveTestStack,
  requiredTestEnv,
} from "./reset-execution-fixtures";
import {
  readManifestRoutes,
  runNextBuild,
  withNextTestPortServer,
} from "./reset-isolation-fixtures";

const configuration = readStackConfiguration("test");
const restoreEnvironment = captureManagedTestEnvironment();

describe("live test stack HTTP reset execution", () => {
  afterEach(async () => {
    applicationWorkGate.endMaintenance();
    await stopArchiveReconciler();
    await closeDatabase();
    restoreEnvironment();
  });

  afterAll(async () => {
    applicationWorkGate.endMaintenance();
    await stopArchiveReconciler();
    await closeDatabase();
    restoreEnvironment();
  });

  it("AC-UMUM.03 resets dirty DB, Auth lockouts, and SeaweedFS via HTTP on .next-test and passes GET /health", async () => {
    applyLiveResetTestEnvironment();
    await polluteLiveTestStack();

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
        const response = await fetch(new URL("/admin/reset-state", origin), {
          method: "POST",
          headers: {
            authorization: `Bearer ${requiredTestEnv("RESET_API_TOKEN")}`,
            "content-type": "application/json",
            origin,
          },
          body: JSON.stringify({ seed: "qa" }),
        });

        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await response.json()).toEqual({ status: "ready", seed: "qa" });

        const healthResponse = await fetch(new URL("/health", origin));

        expect(healthResponse.status).toBe(200);
        expect(await healthResponse.json()).toEqual({
          status: "ok",
          dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
        });
      },
    );

    const bootstrapSql = postgres(requiredTestEnv("DATABASE_BOOTSTRAP_URL"), { max: 1 });

    try {
      const [counts] = await bootstrapSql<
        { programs: number; profiles: number; attempts: number }[]
      >`
        SELECT
          (SELECT count(*)::int FROM academic.program_studi) AS programs,
          (SELECT count(*)::int FROM academic.profiles) AS profiles,
          (SELECT count(*)::int FROM public.test_auth_password_attempts) AS attempts
      `;

      expect(counts).toEqual({ programs: 0, profiles: 1, attempts: 0 });

      const [controlRow] = await bootstrapSql<
        { stack_id: string; maintenance: boolean; seed_profile: string | null; phase: string }[]
      >`
        SELECT stack_id, maintenance, seed_profile, phase
        FROM ops.reset_state
        WHERE id = 1
      `;

      expect(controlRow).toEqual({
        stack_id: requiredTestEnv("RESET_STACK_ID"),
        maintenance: false,
        seed_profile: null,
        phase: "idle",
      });
    } finally {
      await bootstrapSql.end({ timeout: 5 });
    }

    const supabaseAdmin = createClient(
      configuration.supabaseUrl,
      requiredTestEnv("SUPABASE_AUTH_ADMIN_KEY"),
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const users = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 50 });

    expect(users.error).toBeNull();
    expect(users.data.users.map((user) => user.email)).toEqual([
      requiredTestEnv("QA_SEED_ADMIN_EMAIL").toLowerCase(),
    ]);

    const authClient = createClient(
      configuration.supabaseUrl,
      configuration.supabasePublishableKey,
      {
        auth: { autoRefreshToken: false, persistSession: false },
      },
    );

    const qaLogin = await authClient.auth.signInWithPassword({
      email: requiredTestEnv("QA_SEED_ADMIN_EMAIL"),
      password: requiredTestEnv("QA_SEED_ADMIN_PASSWORD"),
    });

    expect(qaLogin.error).toBeNull();
    expect(await listLiveTestBucketKeys()).toEqual([]);
  }, 120_000);
});
