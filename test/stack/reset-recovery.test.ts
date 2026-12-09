import { createHash, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/health/route";
import {
  type ArchiveObjectStore,
  createArchiveReconcilerRunner,
  MemoryArchiveRepository,
} from "@/modules/archive";
import {
  createLiveResetGateway,
  createResetHandler,
  createResumableResetExecutor,
  type ResetActivePhase,
} from "@/modules/system-operations";
import { stopArchiveReconciler } from "@/server/archive";
import { readResetEnvironment, readStackConfiguration } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  applicationWorkGate,
  runWithApplicationWorkPermit,
  withRouteHandlerWorkPermit,
  withServerActionWorkPermit,
  WorkGateMaintenanceError,
} from "@/server/system/work-gate";
import {
  applyLiveResetTestEnvironment,
  captureManagedTestEnvironment,
  createTrackedLiveResetAdapter,
  listLiveTestBucketKeys,
  polluteLiveTestStack,
  requiredTestEnv,
  resetControlRowToIdle,
} from "./reset-execution-fixtures";

const configuration = readStackConfiguration("test");
const restoreEnvironment = captureManagedTestEnvironment();

function createResetRequest(seed: string): Request {
  return new Request(`${configuration.appOrigin}/admin/reset-state`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${requiredTestEnv("RESET_API_TOKEN")}`,
      "content-type": "application/json",
      origin: configuration.appOrigin,
    },
    body: JSON.stringify({ seed }),
  });
}

describe("live test stack reset recovery and drain", () => {
  beforeEach(async () => {
    await resetControlRowToIdle();
  });

  afterEach(async () => {
    applicationWorkGate.endMaintenance();
    await stopArchiveReconciler();
    await closeDatabase();
    await resetControlRowToIdle();
    restoreEnvironment();
  });

  afterAll(async () => {
    applicationWorkGate.endMaintenance();
    await stopArchiveReconciler();
    await closeDatabase();
    restoreEnvironment();
  });

  it("AC-UMUM.03 holds maintenance on partial failure, blocks app and reconciler, rejects concurrent or conflicting seed with 409, and resumes from failed phase", async () => {
    applyLiveResetTestEnvironment();
    const polluted = await polluteLiveTestStack();

    let failStorage = true;
    const executedPhases: ResetActivePhase[] = [];

    const adapter = createTrackedLiveResetAdapter({
      shouldFailStorage: () => failStorage,
      onPhaseExecuted: (phase) => {
        executedPhases.push(phase);
      },
    });

    const handler = createResetHandler({
      readConfig: readResetEnvironment,
      gateway: createLiveResetGateway(),
      executeReset: createResumableResetExecutor(adapter),
    });

    const failedResponse = await handler(createResetRequest("qa"));

    expect(failedResponse.status).toBe(503);
    await expect(failedResponse.json()).resolves.toMatchObject({
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        phase: "storage",
        message: "Pemulihan penyimpanan gagal. Ulangi reset dengan profil seed yang sama.",
      },
    });
    expect(executedPhases).toEqual(["quiescing", "database", "auth", "storage"]);
    expect(await listLiveTestBucketKeys()).toContain(polluted.staleObjectKey);

    const duringMaintenanceHealth = await healthGet(
      new Request(`${configuration.appOrigin}/health`),
    );

    expect(duringMaintenanceHealth.status).toBe(503);
    await expect(duringMaintenanceHealth.json()).resolves.toEqual({
      status: "unavailable",
      reason: "maintenance",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });

    const blockedRoute = await withRouteHandlerWorkPermit(async () => Response.json({ ok: true }));

    expect(blockedRoute.status).toBe(503);

    const blockedAction = await withServerActionWorkPermit(async () => ({
      ok: true,
      data: "should-not-run",
    }));

    expect(blockedAction).toMatchObject({ ok: false, error: { code: "DEPENDENCY_UNAVAILABLE" } });

    await expect(
      withIdentityRlsContext("10000000-0000-4000-8000-000000000002", async () => "blocked"),
    ).rejects.toBeInstanceOf(WorkGateMaintenanceError);

    const wrongSeedResponse = await handler(createResetRequest("dev"));

    expect(wrongSeedResponse.status).toBe(409);
    await expect(wrongSeedResponse.json()).resolves.toMatchObject({
      error: { code: "RESET_CONFLICT" },
    });

    const heldLock = await adapter.acquireExclusiveLock(readResetEnvironment());

    expect(heldLock.status).toBe("acquired");

    if (heldLock.status !== "acquired") {
      throw new Error("Expected live reset exclusive lock acquisition.");
    }

    try {
      const concurrentResponse = await handler(createResetRequest("qa"));

      expect(concurrentResponse.status).toBe(409);
      await expect(concurrentResponse.json()).resolves.toMatchObject({
        error: { code: "RESET_CONFLICT" },
      });
    } finally {
      await heldLock.release();
    }

    failStorage = false;
    executedPhases.length = 0;

    const resumedResponse = await handler(createResetRequest("qa"));

    expect(resumedResponse.status).toBe(200);
    expect(await resumedResponse.json()).toEqual({ status: "ready", seed: "qa" });
    expect(executedPhases).toEqual(["quiescing", "storage", "seeding", "verification"]);
    expect(await listLiveTestBucketKeys()).toEqual([]);

    const recoveredHealth = await healthGet(new Request(`${configuration.appOrigin}/health`));

    expect(recoveredHealth.status).toBe(200);
  }, 60_000);

  it("AC-UMUM.03 drains in-flight archive reconciliation work before resetting database and resumes cleanly", async () => {
    applyLiveResetTestEnvironment();

    let enteredHead!: () => void;

    const headEntered = new Promise<void>((resolve) => {
      enteredHead = resolve;
    });

    let releaseHead!: () => void;

    const headGate = new Promise<void>((resolve) => {
      releaseHead = resolve;
    });

    const bytes = new TextEncoder().encode("%PDF-1.7 quiesce sweep");
    const sha = createHash("sha256").update(bytes).digest("hex");
    const requestId = randomUUID();
    const classId = randomUUID();
    const objectKey = `archive/${classId}/${requestId}`;

    const objectStore: ArchiveObjectStore = {
      async put() {},
      async open() {
        return new ReadableStream();
      },
      async delete() {},
      async checkBucket() {},
      async head() {
        enteredHead();
        await headGate;

        return { sizeBytes: bytes.byteLength, contentSha256: sha, contentType: "application/pdf" };
      },
    };

    const store = new MemoryArchiveRepository({
      classes: [{ id: classId }],
      operations: [
        {
          id: requestId,
          kelasId: classId,
          actorId: "10000000-0000-4000-8000-000000000002",
          operation: "upload",
          archiveId: randomUUID(),
          jenisDokumen: "dhk",
          objectKey,
          filename: "DHK_Drain.pdf",
          contentType: "application/pdf",
          sizeBytes: bytes.byteLength,
          contentSha256: sha,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: "2026-12-01T08:00:00.000Z",
          createdAt: "2026-12-01T08:00:00.000Z",
          updatedAt: "2026-12-01T08:00:00.000Z",
        },
      ],
      objectStore,
    });

    const runner = createArchiveReconcilerRunner(store, objectStore, {
      now: () => new Date("2026-12-01T08:05:00.000Z"),
      runSweep: (sweep) => runWithApplicationWorkPermit(sweep, () => null),
    });

    const secondaryRunner = createArchiveReconcilerRunner(store, objectStore, {
      now: () => new Date("2026-12-01T08:05:00.000Z"),
      runSweep: (sweep) => runWithApplicationWorkPermit(sweep, () => null),
    });

    const sweepPromise = runner.reconcileOnce();

    await headEntered;

    let databaseTouched = false;
    let enteredQuiescing!: () => void;

    const quiescingEntered = new Promise<void>((resolve) => {
      enteredQuiescing = resolve;
    });

    const adapter = createTrackedLiveResetAdapter({
      onPhaseExecuted: (phase) => {
        if (phase === "quiescing") {
          enteredQuiescing();
        }

        if (phase === "database") {
          databaseTouched = true;
        }
      },
    });

    const handler = createResetHandler({
      readConfig: readResetEnvironment,
      gateway: createLiveResetGateway(),
      executeReset: createResumableResetExecutor(adapter),
    });

    const resetPromise = handler(createResetRequest("qa"));

    await quiescingEntered;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 150));
    expect(databaseTouched).toBe(false);
    expect(await secondaryRunner.reconcileOnce()).toBeNull();

    releaseHead();
    await expect(sweepPromise).resolves.toMatchObject({ pendingProcessed: 1, succeeded: 1 });

    const resetResponse = await resetPromise;

    expect(resetResponse.status).toBe(200);
    expect(databaseTouched).toBe(true);
    await runner.stop();
    await secondaryRunner.stop();
  }, 60_000);
});
