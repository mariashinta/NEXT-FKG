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
const pdfBytes = new TextEncoder().encode("%PDF-1.7 backoff payload");
const pdfSha256 = createHash("sha256").update(pdfBytes).digest("hex");

async function expectNextAttemptAt(
  repository: MemoryArchiveRepository,
  requestId: string,
  expectedMs: number,
): Promise<void> {
  const op = await repository.loadOperation(requestId);

  expect(op?.nextAttemptAt?.getTime()).toBe(expectedMs);
}

async function runTransientPass(
  repository: MemoryArchiveRepository,
  objectStore: MemoryArchiveObjectStore,
  atTime: Date,
  policy: {
    baseRetryDelayMs: number;
    maxRetryDelayMs: number;
    maxPendingDurationMs: number;
    latePutGraceMs: number;
  },
  deleteErrorCode: "TIMEOUT" | "AMBIGUOUS",
) {
  objectStore.schedule("head", { failWith: { code: "TIMEOUT" } });
  objectStore.schedule("delete", { failWith: { code: deleteErrorCode } });

  return reconcileArchiveOperations(repository, objectStore, {
    now: () => atTime,
    policy,
  });
}

describe("archive reconciliation exponential backoff", () => {
  it("AC-AR-001.03 AC-AR-004.04 AC-UMUM.03 applies exponential backoff, expires pending uploads, and keeps unverified deletes pending until absence is confirmed", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const deleteTargetId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
    const deleteKey = `archive/${classAId}/delete-target`;
    const pendingUploadId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
    const pendingDeleteId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";

    await objectStore.put(
      deleteKey,
      new File([pdfBytes], "DHK_DeleteTarget.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const t0 = new Date("2026-12-01T08:00:00.000Z");

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        {
          id: deleteTargetId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_DeleteTarget.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:00:00.000Z",
          objectKey: deleteKey,
        },
      ],
      operations: [
        {
          id: pendingUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee9",
          jenisDokumen: "dhk",
          objectKey: `archive/${classAId}/${pendingUploadId}`,
          filename: "DHK_Pending.pdf",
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
          id: pendingDeleteId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "delete",
          archiveId: deleteTargetId,
          jenisDokumen: "dhk",
          objectKey: deleteKey,
          filename: null,
          contentType: null,
          sizeBytes: null,
          contentSha256: null,
          state: "pending",
          lastErrorCode: "AMBIGUOUS",
          nextAttemptAt: t0.toISOString(),
          createdAt: t0.toISOString(),
          updatedAt: t0.toISOString(),
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);

    const policy = {
      baseRetryDelayMs: 1_000,
      maxRetryDelayMs: 4_000,
      maxPendingDurationMs: 12_000,
      latePutGraceMs: 2_000,
    };

    const pass1Time = new Date(t0.getTime() + 100);
    const pass1 = await runTransientPass(repository, objectStore, pass1Time, policy, "AMBIGUOUS");

    expect(pass1).toMatchObject({ pendingProcessed: 2, rescheduled: 2, failed: 0 });
    await expectNextAttemptAt(repository, pendingUploadId, pass1Time.getTime() + 1_000);
    await expectNextAttemptAt(repository, pendingDeleteId, pass1Time.getTime() + 1_000);

    const passTooEarly = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(pass1Time.getTime() + 500),
      policy,
    });

    expect(passTooEarly.pendingProcessed).toBe(0);

    const pass2Time = new Date(pass1Time.getTime() + 1_000);
    await runTransientPass(repository, objectStore, pass2Time, policy, "TIMEOUT");
    await expectNextAttemptAt(repository, pendingUploadId, pass2Time.getTime() + 2_000);

    const pass3Time = new Date(pass2Time.getTime() + 2_000);
    await runTransientPass(repository, objectStore, pass3Time, policy, "AMBIGUOUS");
    await expectNextAttemptAt(repository, pendingUploadId, pass3Time.getTime() + 4_000);

    const pass4Time = new Date(pass3Time.getTime() + 4_000);
    await runTransientPass(repository, objectStore, pass4Time, policy, "AMBIGUOUS");
    await expectNextAttemptAt(repository, pendingUploadId, pass4Time.getTime() + 4_000);

    await expect(service.openPreview(actor, classAId, deleteTargetId)).resolves.toMatchObject({
      ok: false,
      error: { code: "ARCHIVE_DELETE_PENDING" },
    });
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: deleteTargetId }],
    });

    objectStore.schedule("delete", { failWith: { code: "TIMEOUT" } });

    const expiredTime = new Date(t0.getTime() + 12_000);

    const expiredPass = await reconcileArchiveOperations(repository, objectStore, {
      now: () => expiredTime,
      policy,
    });

    expect(expiredPass).toMatchObject({ pendingProcessed: 2, rescheduled: 1, failed: 1 });
    await expectNextAttemptAt(repository, pendingDeleteId, expiredTime.getTime() + 4_000);

    await expect(service.getOperation(actor, classAId, pendingUploadId)).resolves.toMatchObject({
      ok: true,
      data: {
        status: "failed",
        code: "STORAGE_UNAVAILABLE",
        message: expect.stringContaining("Mulai unggahan baru"),
      },
    });
    await expect(service.getOperation(actor, classAId, pendingDeleteId)).resolves.toMatchObject({
      ok: true,
      data: {
        status: "pending",
      },
    });
    await expect(service.openPreview(actor, classAId, deleteTargetId)).resolves.toMatchObject({
      ok: false,
      error: { code: "ARCHIVE_DELETE_PENDING" },
    });

    const pastDeadlineTime = new Date(expiredTime.getTime() + 4_000);
    objectStore.schedule("head", { failWith: { code: "STORAGE_UNAVAILABLE" } });

    const failedHeadPass = await reconcileArchiveOperations(repository, objectStore, {
      now: () => pastDeadlineTime,
      policy,
    });

    expect(failedHeadPass).toMatchObject({ pendingProcessed: 1, rescheduled: 1, failed: 0 });
    await expectNextAttemptAt(repository, pendingDeleteId, pastDeadlineTime.getTime() + 4_000);
    await expect(service.openPreview(actor, classAId, deleteTargetId)).resolves.toMatchObject({
      ok: false,
      error: { code: "ARCHIVE_DELETE_PENDING" },
    });

    await objectStore.delete(deleteKey);

    const confirmMissingPass = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(pastDeadlineTime.getTime() + 4_000),
      policy,
    });

    expect(confirmMissingPass).toMatchObject({ pendingProcessed: 1, succeeded: 1, failed: 0 });
    await expect(service.getOperation(actor, classAId, pendingDeleteId)).resolves.toMatchObject({
      ok: true,
      data: {
        status: "completed",
        archiveId: deleteTargetId,
      },
    });
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [],
    });
  });
});
