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
const pdfBytes = new TextEncoder().encode("%PDF-1.7 orphan cleanup payload");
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

describe("archive orphan cleanup and late PUT recheck", () => {
  it("AC-AR-001.03 AC-AR-004.03 cleans failed upload orphans including late PUTs after timeout while protecting referenced and unregistered objects", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const failedUploadId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
    const referencedUploadId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
    const failedDeleteId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd3";
    const latePutKey = `archive/${classAId}/${failedUploadId}`;
    const referencedKey = `archive/${classAId}/referenced-entry`;
    const deleteKeepKey = `archive/${classAId}/delete-failed-entry`;
    const unregisteredKey = `archive/${classAId}/unregistered-object`;

    await objectStore.put(
      referencedKey,
      new File([pdfBytes], "DHK_Referenced.pdf", { type: "application/pdf" }),
      pdfSha256,
    );
    await objectStore.put(
      deleteKeepKey,
      new File([pdfBytes], "DHK_DeleteKeep.pdf", { type: "application/pdf" }),
      pdfSha256,
    );
    await objectStore.put(
      unregisteredKey,
      new File([pdfBytes], "DHK_Unregistered.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const t0 = new Date("2026-12-01T08:00:00.000Z");

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        {
          id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_Referenced.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:00:00.000Z",
          objectKey: referencedKey,
        },
        {
          id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2",
          classId: classAId,
          kind: "dhun",
          fileName: "DHK_DeleteKeep.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:10:00.000Z",
          objectKey: deleteKeepKey,
        },
      ],
      operations: [
        {
          id: failedUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee9",
          jenisDokumen: "dhk",
          objectKey: latePutKey,
          filename: "DHK_LatePut.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "failed",
          lastErrorCode: "STORAGE_UNAVAILABLE",
          nextAttemptAt: t0.toISOString(),
          createdAt: "2026-12-01T07:30:00.000Z",
          updatedAt: t0.toISOString(),
        },
        {
          id: referencedUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
          jenisDokumen: "dhk",
          objectKey: referencedKey,
          filename: "DHK_Referenced.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "failed",
          lastErrorCode: "STORAGE_UNAVAILABLE",
          nextAttemptAt: t0.toISOString(),
          createdAt: "2026-12-01T07:30:00.000Z",
          updatedAt: t0.toISOString(),
        },
        {
          id: failedDeleteId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "delete",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2",
          jenisDokumen: "dhun",
          objectKey: deleteKeepKey,
          filename: null,
          contentType: null,
          sizeBytes: null,
          contentSha256: null,
          state: "failed",
          lastErrorCode: "STORAGE_UNAVAILABLE",
          nextAttemptAt: t0.toISOString(),
          createdAt: "2026-12-01T07:30:00.000Z",
          updatedAt: t0.toISOString(),
        },
      ],
      objectStore,
    });

    const policy = {
      baseRetryDelayMs: 1_000,
      maxRetryDelayMs: 4_000,
      maxPendingDurationMs: 10_000,
      latePutGraceMs: 5_000,
    };

    const firstCleanup = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(t0.getTime() + 500),
      policy,
    });

    expect(firstCleanup).toMatchObject({ orphansCleaned: 0, orphansDeferred: 1 });
    expect((await repository.loadOperation(failedUploadId))?.nextAttemptAt?.getTime()).toBe(
      t0.getTime() + 5_000,
    );

    await objectStore.put(
      latePutKey,
      new File([pdfBytes], "DHK_LatePut.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    objectStore.schedule("delete", { failWith: { code: "TIMEOUT" } });

    const failedDeleteCleanup = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(t0.getTime() + 5_000),
      policy,
    });

    expect(failedDeleteCleanup).toMatchObject({ orphansCleaned: 0, orphansDeferred: 1 });
    await expect(objectStore.head(latePutKey)).resolves.not.toBeNull();

    const finalCleanup = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(t0.getTime() + 6_000),
      policy,
    });

    expect(finalCleanup).toMatchObject({ orphansCleaned: 1, orphansDeferred: 0 });
    expect((await repository.loadOperation(failedUploadId))?.nextAttemptAt).toBeNull();
    await expect(objectStore.head(latePutKey)).resolves.toBeNull();

    await expect(objectStore.head(referencedKey)).resolves.not.toBeNull();
    await expect(objectStore.head(deleteKeepKey)).resolves.not.toBeNull();
    await expect(objectStore.head(unregisteredKey)).resolves.not.toBeNull();

    const service = createArchiveService(repository);
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [{ fileName: "DHK_DeleteKeep.pdf" }, { fileName: "DHK_Referenced.pdf" }],
    });
  });

  it("skips storage delete for a stale orphan candidate after another worker reschedules it", async () => {
    const backingStore = new MemoryArchiveObjectStore();
    const t0 = new Date("2026-12-01T08:00:00.000Z");

    const makeFailedOp = (id: string, archiveId: string, objectKey: string) => ({
      id,
      kelasId: classAId,
      actorId: actor.id,
      operation: "upload" as const,
      archiveId,
      jenisDokumen: "dhk" as const,
      objectKey,
      filename: "DHK_Orphan.pdf",
      contentType: "application/pdf" as const,
      sizeBytes: pdfBytes.byteLength,
      contentSha256: pdfSha256,
      state: "failed" as const,
      lastErrorCode: "STORAGE_UNAVAILABLE",
      nextAttemptAt: t0.toISOString(),
      createdAt: "2026-12-01T07:50:00.000Z",
      updatedAt: "2026-12-01T07:50:00.000Z",
    });

    const orphanAId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd4";
    const orphanBId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd5";
    const orphanAKey = `archive/${classAId}/${orphanAId}`;
    const orphanBKey = `archive/${classAId}/${orphanBId}`;

    await backingStore.put(
      orphanBKey,
      new File([pdfBytes], "DHK_Orphan.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      operations: [
        makeFailedOp(orphanAId, "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3", orphanAKey),
        makeFailedOp(orphanBId, "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4", orphanBKey),
      ],
      objectStore: backingStore,
    });

    const policy = { baseRetryDelayMs: 1_000, latePutGraceMs: 5_000 };
    const enteredFirstDelete = createDeferred();
    const releaseFirstDelete = createDeferred();
    const worker2DeletedKeys: string[] = [];

    const worker2ObjectStore: ArchiveObjectStore = {
      put: backingStore.put.bind(backingStore),
      head: backingStore.head.bind(backingStore),
      open: backingStore.open.bind(backingStore),
      checkBucket: backingStore.checkBucket.bind(backingStore),
      async delete(key) {
        worker2DeletedKeys.push(key);

        if (key === orphanAKey) {
          enteredFirstDelete.resolve();
          await releaseFirstDelete.promise;
        }

        return backingStore.delete(key);
      },
    };

    const worker1Store = new MemoryArchiveObjectStore();
    worker1Store.schedule("delete", { failWith: { code: "TIMEOUT" } });

    const worker2Promise = reconcileArchiveOperations(repository, worker2ObjectStore, {
      now: () => t0,
      policy,
    });

    await enteredFirstDelete.promise;

    await expect(
      reconcileArchiveOperations(repository, worker1Store, { now: () => t0, policy }),
    ).resolves.toMatchObject({ skippedLocked: 1, orphansDeferred: 1 });

    releaseFirstDelete.resolve();

    await expect(worker2Promise).resolves.toMatchObject({ orphansCleaned: 1, orphansDeferred: 0 });
    expect(worker2DeletedKeys).toEqual([orphanAKey]);
    expect((await repository.loadOperation(orphanBId))?.nextAttemptAt?.getTime()).toBe(
      t0.getTime() + 1_000,
    );
    await expect(backingStore.head(orphanBKey)).resolves.not.toBeNull();
  });
});
