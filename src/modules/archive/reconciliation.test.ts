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
const pdfBytes = new TextEncoder().encode("%PDF-1.7 reconciliation upload payload");
const pdfSha256 = createHash("sha256").update(pdfBytes).digest("hex");
const priorPdfBytes = new TextEncoder().encode("%PDF-1.7 prior version payload");
const priorSha256 = createHash("sha256").update(priorPdfBytes).digest("hex");

describe("archive pending reconciliation", () => {
  it("AC-AR-001.03 AC-AR-003.04 AC-AR-004.03 recovers a due pending upload whose object is verified in storage once while preserving prior history", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const priorArchiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
    const priorKey = `archive/${classAId}/prior-op`;
    const pendingReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
    const pendingArchiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2";
    const pendingKey = `archive/${classAId}/${pendingReqId}`;

    await objectStore.put(
      priorKey,
      new File([priorPdfBytes], "DHK_Prior.pdf", { type: "application/pdf" }),
      priorSha256,
    );
    await objectStore.put(
      pendingKey,
      new File([pdfBytes], "DHK_Recovered.pdf", { type: "application/pdf" }),
      pdfSha256,
    );

    const createdAt = "2026-12-01T08:00:00.000Z";
    const dueAt = "2026-12-01T08:00:30.000Z";
    const futureReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        {
          id: priorArchiveId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_Prior.pdf",
          fileSize: priorPdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:00:00.000Z",
          objectKey: priorKey,
        },
      ],
      operations: [
        {
          id: pendingReqId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: pendingArchiveId,
          jenisDokumen: "dhk",
          objectKey: pendingKey,
          filename: "DHK_Recovered.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: dueAt,
          createdAt,
          updatedAt: createdAt,
        },
        {
          id: futureReqId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3",
          jenisDokumen: "dhun",
          objectKey: `archive/${classAId}/${futureReqId}`,
          filename: "DHUN_NotDue.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: pdfSha256,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: "2026-12-01T08:05:00.000Z",
          createdAt,
          updatedAt: createdAt,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    const now = new Date("2026-12-01T08:01:00.000Z");

    const summary = await reconcileArchiveOperations(repository, objectStore, {
      now: () => now,
    });

    expect(summary).toEqual({
      pendingProcessed: 1,
      succeeded: 1,
      rescheduled: 0,
      failed: 0,
      orphansCleaned: 0,
      orphansDeferred: 0,
      skippedLocked: 0,
    });

    await expect(service.getOperation(actor, classAId, pendingReqId)).resolves.toEqual({
      ok: true,
      data: { status: "completed", archiveId: pendingArchiveId },
    });

    await expect(service.getOperation(actor, classAId, futureReqId)).resolves.toEqual({
      ok: true,
      data: { status: "pending", requestId: futureReqId },
    });

    const history = await service.listHistory(actor, classAId);

    expect(history).toMatchObject({
      ok: true,
      data: [
        { id: pendingArchiveId, fileName: "DHK_Recovered.pdf" },
        { id: priorArchiveId, fileName: "DHK_Prior.pdf" },
      ],
    });

    const secondPass = await reconcileArchiveOperations(repository, objectStore, {
      now: () => now,
    });

    expect(secondPass).toEqual({
      pendingProcessed: 0,
      succeeded: 0,
      rescheduled: 0,
      failed: 0,
      orphansCleaned: 0,
      orphansDeferred: 0,
      skippedLocked: 0,
    });
    expect(
      (await service.listHistory(actor, classAId)).ok &&
        (await service.listHistory(actor, classAId)),
    ).toMatchObject({
      ok: true,
      data: [{ id: pendingArchiveId }, { id: priorArchiveId }],
    });
  });

  it("AC-AR-003.04 AC-AR-004.04 reconciles pending deletes both when object is already gone and when object still exists", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const goneArchiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
    const presentArchiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2";
    const untouchedArchiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3";
    const goneKey = `archive/${classAId}/gone-op`;
    const presentKey = `archive/${classAId}/present-op`;
    const untouchedKey = `archive/${classAId}/untouched-op`;
    const goneReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd3";
    const presentReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd4";

    await objectStore.put(
      presentKey,
      new File([pdfBytes], "DHK_StillThere.pdf", { type: "application/pdf" }),
      pdfSha256,
    );
    await objectStore.put(
      untouchedKey,
      new File([priorPdfBytes], "DHUN_Untouched.pdf", { type: "application/pdf" }),
      priorSha256,
    );

    const createdAt = "2026-12-01T08:00:00.000Z";
    const dueAt = "2026-12-01T08:00:30.000Z";

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        {
          id: goneArchiveId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_AlreadyGone.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:00:00.000Z",
          objectKey: goneKey,
        },
        {
          id: presentArchiveId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_StillThere.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:10:00.000Z",
          objectKey: presentKey,
        },
        {
          id: untouchedArchiveId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_Untouched.pdf",
          fileSize: priorPdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T07:20:00.000Z",
          objectKey: untouchedKey,
        },
      ],
      operations: [
        {
          id: goneReqId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "delete",
          archiveId: goneArchiveId,
          jenisDokumen: "dhk",
          objectKey: goneKey,
          filename: null,
          contentType: null,
          sizeBytes: null,
          contentSha256: null,
          state: "pending",
          lastErrorCode: "AMBIGUOUS",
          nextAttemptAt: dueAt,
          createdAt,
          updatedAt: createdAt,
        },
        {
          id: presentReqId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "delete",
          archiveId: presentArchiveId,
          jenisDokumen: "dhk",
          objectKey: presentKey,
          filename: null,
          contentType: null,
          sizeBytes: null,
          contentSha256: null,
          state: "pending",
          lastErrorCode: "TIMEOUT",
          nextAttemptAt: dueAt,
          createdAt,
          updatedAt: createdAt,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);

    const summary = await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date("2026-12-01T08:01:00.000Z"),
    });

    expect(summary).toEqual({
      pendingProcessed: 2,
      succeeded: 2,
      rescheduled: 0,
      failed: 0,
      orphansCleaned: 0,
      orphansDeferred: 0,
      skippedLocked: 0,
    });

    await expect(service.getOperation(actor, classAId, goneReqId)).resolves.toEqual({
      ok: true,
      data: { status: "completed", archiveId: goneArchiveId },
    });
    await expect(service.getOperation(actor, classAId, presentReqId)).resolves.toEqual({
      ok: true,
      data: { status: "completed", archiveId: presentArchiveId },
    });
    await expect(objectStore.head(presentKey)).resolves.toBeNull();
    await expect(objectStore.head(untouchedKey)).resolves.not.toBeNull();
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: untouchedArchiveId, fileName: "DHUN_Untouched.pdf" }],
    });
  });
});
