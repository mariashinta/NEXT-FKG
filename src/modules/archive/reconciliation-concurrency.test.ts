import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import {
  type ArchiveObjectStore,
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveService,
  reconcileArchiveOperations,
} from "./index";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;
const classAId = "11111111-1111-4111-8111-111111111111";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 concurrent reconciliation payload");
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

describe("archive reconciliation concurrency and state transitions", () => {
  it("AC-AR-001.03 AC-AR-004.04 skips locked in-flight operations and publishes terminal result once across concurrent upload and reconciler", async () => {
    const backingStore = new MemoryArchiveObjectStore();
    const enteredPut = createDeferred();
    const gate = createDeferred();

    const objectStore: ArchiveObjectStore = {
      head: backingStore.head.bind(backingStore),
      open: backingStore.open.bind(backingStore),
      delete: backingStore.delete.bind(backingStore),
      checkBucket: backingStore.checkBucket.bind(backingStore),
      async put(key, fileToPut, sha256) {
        enteredPut.resolve();
        await gate.promise;

        return backingStore.put(key, fileToPut, sha256);
      },
    };

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);
    const requestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
    const file = new File([pdfBytes], "DHK_Locked.pdf", { type: "application/pdf" });

    const uploadPromise = service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId,
      file,
    });

    await enteredPut.promise;

    const duringInFlight = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(Date.now() + 60_000),
    });

    expect(duringInFlight).toMatchObject({ skippedLocked: 1, pendingProcessed: 0, succeeded: 0 });

    gate.resolve();

    const uploadResult = await uploadPromise;
    expect(uploadResult).toMatchObject({ ok: true, data: { status: "completed" } });

    const afterCompletion = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(Date.now() + 60_000),
    });

    expect(afterCompletion).toMatchObject({ pendingProcessed: 0, succeeded: 0, skippedLocked: 0 });
    expect(
      (await service.listHistory(actor, classAId)).ok &&
        (await service.listHistory(actor, classAId)),
    ).toMatchObject({
      ok: true,
      data: [{ fileName: "DHK_Locked.pdf" }],
    });
  });

  it("rejects invalid state transitions from terminal succeeded or failed states with INVALID_TRANSITION", async () => {
    const succeededId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
    const failedId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd3";
    const t0 = "2026-12-01T08:00:00.000Z";

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      operations: [
        {
          id: succeededId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
          jenisDokumen: "dhk",
          objectKey: `archive/${classAId}/${succeededId}`,
          filename: "DHK_Terminal.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "succeeded",
          lastErrorCode: null,
          nextAttemptAt: null,
          createdAt: t0,
          updatedAt: t0,
        },
        {
          id: failedId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2",
          jenisDokumen: "dhk",
          objectKey: `archive/${classAId}/${failedId}`,
          filename: "DHK_Failed.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "failed",
          lastErrorCode: "STORAGE_UNAVAILABLE",
          nextAttemptAt: null,
          createdAt: t0,
          updatedAt: t0,
        },
      ],
    });

    const now = new Date("2026-12-01T08:01:00.000Z");

    await expect(repository.commitUploadSuccess(succeededId, now)).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
    await expect(
      repository.markOperationFailed(succeededId, "STORAGE_UNAVAILABLE", null, now),
    ).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
    await expect(repository.commitUploadSuccess(failedId, now)).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
    await expect(repository.reschedulePending(failedId, "TIMEOUT", now, now)).rejects.toMatchObject(
      {
        code: "INVALID_TRANSITION",
      },
    );
  });

  it("skips storage I/O for a stale pending candidate after another worker reschedules it", async () => {
    const backingStore = new MemoryArchiveObjectStore();
    const firstOpId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd4";
    const secondOpId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd5";
    const firstKey = `archive/${classAId}/${firstOpId}`;
    const secondKey = `archive/${classAId}/${secondOpId}`;

    await backingStore.put(
      firstKey,
      new File([pdfBytes], "DHK_First.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const t0 = new Date("2026-12-01T08:00:00.000Z");

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      operations: [
        {
          id: firstOpId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3",
          jenisDokumen: "dhk",
          objectKey: firstKey,
          filename: "DHK_First.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: t0.toISOString(),
          createdAt: t0.toISOString(),
          updatedAt: t0.toISOString(),
        },
        {
          id: secondOpId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4",
          jenisDokumen: "dhun",
          objectKey: secondKey,
          filename: "DHUN_Second.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: t0.toISOString(),
          createdAt: t0.toISOString(),
          updatedAt: t0.toISOString(),
        },
      ],
      objectStore: backingStore,
    });

    const policy = {
      baseRetryDelayMs: 1_000,
      maxRetryDelayMs: 4_000,
      maxPendingDurationMs: 10_000,
      latePutGraceMs: 2_000,
    };

    const enteredFirstHead = createDeferred();
    const releaseFirstHead = createDeferred();
    const worker2HeadKeys: string[] = [];

    const worker2ObjectStore: ArchiveObjectStore = {
      put: backingStore.put.bind(backingStore),
      open: backingStore.open.bind(backingStore),
      delete: backingStore.delete.bind(backingStore),
      checkBucket: backingStore.checkBucket.bind(backingStore),
      async head(key) {
        worker2HeadKeys.push(key);

        if (key === firstKey) {
          enteredFirstHead.resolve();
          await releaseFirstHead.promise;
        }

        return backingStore.head(key);
      },
    };

    const worker1Store = new MemoryArchiveObjectStore();
    worker1Store.schedule("head", { failWith: { code: "TIMEOUT" } });

    const worker2Promise = reconcileArchiveOperations(repository, worker2ObjectStore, {
      now: () => t0,
      policy,
    });

    await enteredFirstHead.promise;

    const worker1Summary = await reconcileArchiveOperations(repository, worker1Store, {
      now: () => t0,
      policy,
    });

    expect(worker1Summary).toMatchObject({
      skippedLocked: 1,
      pendingProcessed: 1,
      rescheduled: 1,
    });

    releaseFirstHead.resolve();

    const worker2Summary = await worker2Promise;

    expect(worker2Summary).toMatchObject({ pendingProcessed: 1, succeeded: 1, rescheduled: 0 });
    expect(worker2HeadKeys).toEqual([firstKey]);
    expect((await repository.loadOperation(secondOpId))?.nextAttemptAt?.getTime()).toBe(
      t0.getTime() + 1_000,
    );
  });
});
