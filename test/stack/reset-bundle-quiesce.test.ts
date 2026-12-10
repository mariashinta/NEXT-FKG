import { setTimeout as delay } from "node:timers/promises";
import postgres from "postgres";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { stopArchiveReconciler } from "@/server/archive";
import { readStackConfiguration } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import { applicationWorkGate } from "@/server/system/work-gate";
import {
  applyLiveResetTestEnvironment,
  captureManagedTestEnvironment,
  requiredTestEnv,
} from "./reset-execution-fixtures";
import {
  readManifestRoutes,
  runNextBuild,
  withNextTestPortServer,
} from "./reset-isolation-fixtures";
import {
  createFakeCookieHeader,
  createSelectiveHeldProxy,
  type HeldHttpProxy,
  seedPendingSweepAndDirtyProgram,
} from "./reset-proxy-fixtures";

const configuration = readStackConfiguration("test");
const restoreEnvironment = captureManagedTestEnvironment();

async function waitForBlockedReconcilerInsert(
  bootstrapSql: postgres.Sql,
  timeoutMs = 15_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const [blocked] = await bootstrapSql<{ total: number }[]>`
      SELECT count(*)::int AS total
      FROM pg_stat_activity
      WHERE pid <> pg_backend_pid()
        AND state = 'active'
        AND wait_event_type = 'Lock'
        AND usename = 'app_archive_reconciler'
        AND query ILIKE '%arsip_dokumen%'
    `;

    if (blocked && blocked.total > 0) return;

    await delay(50);
  }

  throw new Error("Timed out waiting for instrumentation sweep write lock on arsip_dokumen.");
}

async function acquireExclusiveArchiveDocumentLock(): Promise<() => Promise<void>> {
  const lockSql = postgres(requiredTestEnv("DATABASE_MIGRATION_URL"), { max: 1 });
  let locked!: () => void;

  const lockAcquired = new Promise<void>((resolve) => {
    locked = resolve;
  });

  let releaseLock!: () => void;

  const holdLock = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });

  const txPromise = lockSql.begin(async (tx) => {
    await tx.unsafe("LOCK TABLE academic.arsip_dokumen IN EXCLUSIVE MODE");
    locked();
    await holdLock;
  });

  await lockAcquired;
  let releasedPromise: Promise<void> | undefined;

  return () => {
    if (releasedPromise) return releasedPromise;

    releasedPromise = (async () => {
      releaseLock();

      try {
        await txPromise;
      } finally {
        await lockSql.end({ timeout: 5 });
      }
    })();

    return releasedPromise;
  };
}

describe("built next-test bundle work-gate and proxy gating", () => {
  const proxies: HeldHttpProxy[] = [];

  afterEach(async () => {
    for (const proxyServer of proxies.splice(0)) {
      await proxyServer.close();
    }

    const bootstrapSql = postgres(requiredTestEnv("DATABASE_BOOTSTRAP_URL"), { max: 1 });

    try {
      await bootstrapSql`
        UPDATE ops.reset_state
        SET maintenance = false, seed_profile = NULL, phase = 'idle'
        WHERE id = 1
      `;
    } finally {
      await bootstrapSql.end({ timeout: 5 });
    }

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

  it("AC-UMUM.03 built reset route waits for instrumentation-started sweep to finish before entering database phase", async () => {
    applyLiveResetTestEnvironment();
    const seeded = await seedPendingSweepAndDirtyProgram();

    runNextBuild({ APP_ENV: "test", ENABLE_RESET_API: "true" });
    expect(await readManifestRoutes(".next-test")).toContain("/admin/reset-state");

    const releaseTableLock = await acquireExclusiveArchiveDocumentLock();

    try {
      await withNextTestPortServer(
        ".next-test",
        {
          APP_ENV: "test",
          ENABLE_RESET_API: "true",
          APP_ORIGIN: configuration.appOrigin,
          APP_PORT: configuration.appPort,
          ARCHIVE_RECONCILER_DATABASE_URL: requiredTestEnv("ARCHIVE_RECONCILER_DATABASE_URL"),
        },
        async (origin) => {
          const bootstrapSql = postgres(requiredTestEnv("DATABASE_BOOTSTRAP_URL"), { max: 1 });

          try {
            await waitForBlockedReconcilerInsert(bootstrapSql);

            let resetSettled = false;
            let earlyOutcome: { status: number; bodyText: string } | undefined;

            const resetPromise = fetch(new URL("/admin/reset-state", origin), {
              method: "POST",
              headers: {
                authorization: `Bearer ${requiredTestEnv("RESET_API_TOKEN")}`,
                "content-type": "application/json",
                origin,
              },
              body: JSON.stringify({ seed: "qa" }),
            }).then(async (response) => {
              resetSettled = true;
              earlyOutcome = { status: response.status, bodyText: await response.clone().text() };

              return response;
            });

            void resetPromise.catch(() => {});
            await expect
              .poll(
                async () => {
                  const [row] = await bootstrapSql<{ maintenance: boolean }[]>`
                    SELECT maintenance FROM ops.reset_state WHERE id = 1
                  `;

                  return row?.maintenance;
                },
                { timeout: 3_500 },
              )
              .toBe(true);
            await delay(350);
            expect({ resetSettled, earlyOutcome }).toEqual({
              resetSettled: false,
              earlyOutcome: undefined,
            });

            const [controlRow] = await bootstrapSql<{ maintenance: boolean; phase: string }[]>`
              SELECT maintenance, phase FROM ops.reset_state WHERE id = 1
            `;

            expect(controlRow).toEqual({ maintenance: true, phase: "quiescing" });

            const [dirtyRow] = await bootstrapSql<{ total: number }[]>`
              SELECT count(*)::int AS total
              FROM academic.program_studi
              WHERE kode = ${`QSC-${seeded.suffix}`}
            `;

            expect(dirtyRow.total).toBe(1);

            await releaseTableLock();
            const response = await resetPromise;

            expect(response.status).toBe(200);
            expect(await response.json()).toEqual({ status: "ready", seed: "qa" });
          } finally {
            await bootstrapSql.end({ timeout: 5 });
          }
        },
      );
    } finally {
      await releaseTableLock();
    }
  }, 120_000);

  it("AC-UMUM.03 makes zero Supabase Auth calls through built Proxy during active maintenance", async () => {
    applyLiveResetTestEnvironment();

    const authProxy = await createSelectiveHeldProxy(
      configuration.supabaseUrl,
      (request) => Boolean(request.url?.includes("/auth/v1/")),
      { holdMatches: false },
    );

    proxies.push(authProxy);

    runNextBuild({ APP_ENV: "test", ENABLE_RESET_API: "true" });

    const bootstrapSql = postgres(requiredTestEnv("DATABASE_BOOTSTRAP_URL"), { max: 1 });

    try {
      await bootstrapSql`
        UPDATE ops.reset_state
        SET maintenance = true, seed_profile = 'qa', phase = 'auth'
        WHERE id = 1
      `;
    } finally {
      await bootstrapSql.end({ timeout: 5 });
    }

    await withNextTestPortServer(
      ".next-test",
      {
        APP_ENV: "test",
        ENABLE_RESET_API: "true",
        APP_ORIGIN: configuration.appOrigin,
        APP_PORT: configuration.appPort,
        SUPABASE_URL: authProxy.endpoint,
      },
      async (origin) => {
        const response = await fetch(new URL("/dashboard", origin), {
          headers: { cookie: createFakeCookieHeader() },
          redirect: "manual",
        });

        await response.body?.cancel();
        expect(authProxy.getMatchCount()).toBe(0);

        const clearSql = postgres(requiredTestEnv("DATABASE_BOOTSTRAP_URL"), { max: 1 });

        try {
          await clearSql`
            UPDATE ops.reset_state
            SET maintenance = false, seed_profile = NULL, phase = 'idle'
            WHERE id = 1
          `;
        } finally {
          await clearSql.end({ timeout: 5 });
        }

        const liveResponse = await fetch(new URL("/dashboard", origin), {
          headers: { cookie: createFakeCookieHeader() },
          redirect: "manual",
        });

        await liveResponse.body?.cancel();
        expect(authProxy.getMatchCount()).toBeGreaterThanOrEqual(1);
      },
    );
  }, 120_000);
});
