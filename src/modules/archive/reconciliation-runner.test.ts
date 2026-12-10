import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createWorkGate } from "@/modules/system-operations";
import {
  type ArchiveObjectStore,
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveReconcilerRunner,
  createArchiveService,
} from "./index";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;
const classAId = "11111111-1111-4111-8111-111111111111";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 runner lifecycle payload");
const pdfSha256 = createHash("sha256").update(pdfBytes).digest("hex");

function createDeferred() {
  let resolvePromise: (() => void) | undefined;

  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve;
  });

  return {
    promise,
    resolve: () => {
      resolvePromise?.();
    },
  };
}

describe("archive reconciler runner lifecycle", () => {
  it("AC-AR-001.03 respects pause gate, recovers on startup, and waits for active sweeps on stop", async () => {
    const backingStore = new MemoryArchiveObjectStore();
    const requestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
    const archiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
    const objectKey = `archive/${classAId}/${requestId}`;

    await backingStore.put(
      objectKey,
      new File([pdfBytes], "DHK_Startup.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const enteredHead = createDeferred();
    const headGate = createDeferred();

    const objectStore: ArchiveObjectStore = {
      put: backingStore.put.bind(backingStore),
      open: backingStore.open.bind(backingStore),
      delete: backingStore.delete.bind(backingStore),
      checkBucket: backingStore.checkBucket.bind(backingStore),
      async head(key) {
        enteredHead.resolve();
        await headGate.promise;

        return backingStore.head(key);
      },
    };

    const t0 = "2026-12-01T08:00:00.000Z";

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      operations: [
        {
          id: requestId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId,
          jenisDokumen: "dhk",
          objectKey,
          filename: "DHK_Startup.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: t0,
          createdAt: t0,
          updatedAt: t0,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    let paused = true;
    let sweepFinished = false;

    const runner = createArchiveReconcilerRunner(repository, objectStore, {
      intervalMs: 50,
      now: () => new Date("2026-12-01T08:05:00.000Z"),
      canRun: () => !paused,
    });

    const pausedSweep = await runner.reconcileOnce();

    expect(pausedSweep).toBeNull();
    await expect(service.getOperation(actor, classAId, requestId)).resolves.toEqual({
      ok: true,
      data: { status: "pending", requestId },
    });

    paused = false;

    runner.start();
    await enteredHead.promise;

    const stopPromise = runner.stop().then(() => {
      sweepFinished = true;
    });

    await Promise.resolve();
    expect(sweepFinished).toBe(false);

    headGate.resolve();
    await stopPromise;

    expect(sweepFinished).toBe(true);
    await expect(service.getOperation(actor, classAId, requestId)).resolves.toEqual({
      ok: true,
      data: { status: "completed", archiveId },
    });
  });

  it("AC-UMUM.03 holds a shared work permit during reconciliation sweeps and skips sweeps during maintenance", async () => {
    const backingStore = new MemoryArchiveObjectStore();
    const requestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
    const archiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2";
    const objectKey = `archive/${classAId}/${requestId}`;

    await backingStore.put(
      objectKey,
      new File([pdfBytes], "DHK_Permit.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const enteredHead = createDeferred();
    const headGate = createDeferred();
    let allowHead = false;

    const objectStore: ArchiveObjectStore = {
      put: backingStore.put.bind(backingStore),
      open: backingStore.open.bind(backingStore),
      delete: backingStore.delete.bind(backingStore),
      checkBucket: backingStore.checkBucket.bind(backingStore),
      async head(key) {
        if (!allowHead) {
          throw new Error("head must not run while maintenance is active");
        }

        enteredHead.resolve();
        await headGate.promise;

        return backingStore.head(key);
      },
    };

    const t0 = "2026-12-01T08:00:00.000Z";

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      operations: [
        {
          id: requestId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId,
          jenisDokumen: "dhk",
          objectKey,
          filename: "DHK_Permit.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: t0,
          createdAt: t0,
          updatedAt: t0,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    const gate = createWorkGate();

    const runner = createArchiveReconcilerRunner(repository, objectStore, {
      now: () => new Date("2026-12-01T08:05:00.000Z"),
      runSweep: (sweep) => gate.runWithPermit(sweep, () => null),
    });

    gate.beginMaintenance();
    await expect(runner.reconcileOnce()).resolves.toBeNull();
    await expect(service.getOperation(actor, classAId, requestId)).resolves.toEqual({
      ok: true,
      data: { status: "pending", requestId },
    });

    gate.endMaintenance();
    allowHead = true;
    const sweepPromise = runner.reconcileOnce();
    await enteredHead.promise;
    await expect(gate.waitForDrain(20)).resolves.toBe(false);

    gate.beginMaintenance();
    await expect(
      gate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("paused");

    let drained = false;

    const drainPromise = gate.waitForDrain(2_000).then((result) => {
      drained = result;

      return result;
    });

    await Promise.resolve();
    expect(drained).toBe(false);

    headGate.resolve();
    await expect(sweepPromise).resolves.toMatchObject({ pendingProcessed: 1, succeeded: 1 });
    await expect(drainPromise).resolves.toBe(true);
    await expect(gate.waitForDrain(20)).resolves.toBe(true);
    gate.endMaintenance();
    await expect(
      gate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("admitted");
    await runner.stop();
  });
});
