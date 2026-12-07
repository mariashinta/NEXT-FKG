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
const pdfBytes = new TextEncoder().encode("%PDF-1.7 definitive failure payload");
const pdfSha256 = createHash("sha256").update(pdfBytes).digest("hex");

describe("archive reconciliation definitive failures", () => {
  it("AC-AR-001.03 AC-AR-004.04 AC-UMUM.03 fails immediately on definitive storage errors or checksum mismatch while preserving business data", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const deleteTargetId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
    const deleteKey = `archive/${classAId}/delete-definitive`;
    const mismatchUploadId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd3";
    const mismatchKey = `archive/${classAId}/${mismatchUploadId}`;
    const deniedUploadId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd4";
    const deniedDeleteId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd5";

    await objectStore.put(
      deleteKey,
      new File([pdfBytes], "DHK_Keep.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const wrongBytes = new TextEncoder().encode("%PDF-1.7 corrupted");
    await objectStore.put(
      mismatchKey,
      new File([wrongBytes], "DHK_Wrong.pdf", { type: "application/pdf" }),
      createHash("sha256").update(wrongBytes).digest("hex"),
    );

    const t0 = new Date("2026-12-01T08:00:00.000Z");

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        {
          id: deleteTargetId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_Keep.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:00:00.000Z",
          objectKey: deleteKey,
        },
      ],
      operations: [
        {
          id: mismatchUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee7",
          jenisDokumen: "dhk",
          objectKey: mismatchKey,
          filename: "DHK_Wrong.pdf",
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
          id: deniedUploadId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee8",
          jenisDokumen: "dhun",
          objectKey: `archive/${classAId}/${deniedUploadId}`,
          filename: "DHUN_Denied.pdf",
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
          id: deniedDeleteId,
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
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: t0.toISOString(),
          createdAt: t0.toISOString(),
          updatedAt: t0.toISOString(),
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);

    objectStore.schedule("head", {});
    objectStore.schedule("head", { failWith: { code: "PERMISSION_DENIED" } });
    objectStore.schedule("head", {});
    objectStore.schedule("delete", { failWith: { code: "BUCKET_UNAVAILABLE" } });

    const summary = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(t0.getTime() + 100),
      policy: { latePutGraceMs: 0 },
    });

    expect(summary).toMatchObject({ pendingProcessed: 3, failed: 3, orphansCleaned: 2 });
    await expect(objectStore.head(mismatchKey)).resolves.toBeNull();
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: deleteTargetId, fileName: "DHK_Keep.pdf" }],
    });

    const preview = await service.openPreview(actor, classAId, deleteTargetId);
    expect(preview.ok).toBe(true);

    if (preview.ok) {
      await preview.data.stream.cancel();
    }
  });
});
