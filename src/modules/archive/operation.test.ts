import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryArchiveObjectStore, MemoryArchiveRepository, createArchiveService } from "./index";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;
const otherActor = { ...actor, id: "99999999-9999-4999-8999-999999999999" };
const classAId = "11111111-1111-4111-8111-111111111111";
const classBId = "22222222-2222-4222-8222-222222222222";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 operation status payload");
const pdfSha256 = createHash("sha256").update(pdfBytes).digest("hex");

describe("archive getOperation status reading", () => {
  it("AC-AR-001.03 AC-AR-004.04 AC-UMUM.03 reads pending, completed, and failed outcomes by class and actor without repeating storage effects", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const pendingUploadId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const completedUploadId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
    const failedUploadId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
    const failedDeleteId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
    const archiveCompletedId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
    const archiveDeleteTargetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      operations: [
        {
          id: pendingUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9",
          jenisDokumen: "dhk",
          objectKey: `archive/${classAId}/${pendingUploadId}`,
          filename: "DHK_Pending.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: null,
        },
        {
          id: completedUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: archiveCompletedId,
          jenisDokumen: "dhk",
          objectKey: `archive/${classAId}/${completedUploadId}`,
          filename: "DHK_Done.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "succeeded",
          lastErrorCode: null,
          nextAttemptAt: null,
        },
        {
          id: failedUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8",
          jenisDokumen: "dhun",
          objectKey: `archive/${classAId}/${failedUploadId}`,
          filename: "DHUN_Failed.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "failed",
          lastErrorCode: "STORAGE_UNAVAILABLE",
          nextAttemptAt: null,
        },
        {
          id: failedDeleteId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "delete",
          archiveId: archiveDeleteTargetId,
          jenisDokumen: "dhk",
          objectKey: `archive/${classAId}/prior`,
          filename: null,
          contentType: null,
          sizeBytes: null,
          contentSha256: null,
          state: "failed",
          lastErrorCode: "STORAGE_UNAVAILABLE",
          nextAttemptAt: null,
        },
      ],
      objectStore,
    });

    objectStore.schedule("head", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "getOperation must not call head." },
    });
    objectStore.schedule("put", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "getOperation must not call put." },
    });
    objectStore.schedule("delete", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "getOperation must not call delete." },
    });

    const service = createArchiveService(repository);

    await expect(
      service.getOperation(actor, classAId.toUpperCase(), pendingUploadId.toUpperCase()),
    ).resolves.toEqual({
      ok: true,
      data: { status: "pending", requestId: pendingUploadId },
    });

    await expect(service.getOperation(actor, classAId, completedUploadId)).resolves.toEqual({
      ok: true,
      data: { status: "completed", archiveId: archiveCompletedId },
    });

    await expect(service.getOperation(actor, classAId, failedUploadId)).resolves.toMatchObject({
      ok: true,
      data: {
        status: "failed",
        code: "STORAGE_UNAVAILABLE",
        message: expect.stringContaining("Mulai unggahan baru"),
      },
    });

    await expect(service.getOperation(actor, classAId, failedDeleteId)).resolves.toMatchObject({
      ok: true,
      data: {
        status: "failed",
        code: "STORAGE_UNAVAILABLE",
        message: expect.stringContaining("Mulai permintaan hapus baru"),
      },
    });

    await expect(service.getOperation(actor, classBId, completedUploadId)).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });

    await expect(
      service.getOperation(otherActor, classAId, completedUploadId),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });

    await expect(
      service.getOperation(actor, classAId, "99999999-0000-4000-8000-000000000000"),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });

    await expect(
      service.getOperation(actor, "not-a-uuid", completedUploadId),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });

    await expect(service.getOperation(actor, classAId, "not-a-uuid")).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
  });
});
