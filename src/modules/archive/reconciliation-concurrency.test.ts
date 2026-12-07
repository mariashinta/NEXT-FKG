import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import {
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
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);
    const requestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
    const file = new File([pdfBytes], "DHK_Locked.pdf", { type: "application/pdf" });

    const gate = createDeferred();
    objectStore.schedule("put", { gate: gate.promise });

    const uploadPromise = service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId,
      file,
    });

    await new Promise((resolve) => setTimeout(resolve, 20));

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
});
