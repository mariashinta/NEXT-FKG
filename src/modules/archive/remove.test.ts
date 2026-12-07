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
const classAId = "11111111-1111-4111-8111-111111111111";
const classBId = "22222222-2222-4222-8222-222222222222";
const pdfV1 = new TextEncoder().encode("%PDF-1.7 remove test v1");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 remove test v2");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x11]);

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

describe("archive remove service", () => {
  it("AC-AR-004.04 deletes only the selected entry and storage object while keeping other versions and kinds", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const dhkV1Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const dhkV2Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
    const dhunId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
    const otherClassEntryId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";

    const dhkV1Key = `archive/${classAId}/op-dhk-1`;
    const dhkV2Key = `archive/${classAId}/op-dhk-2`;
    const dhunKey = `archive/${classAId}/op-dhun-1`;
    const otherKey = `archive/${classBId}/op-other-1`;

    await objectStore.put(
      dhkV1Key,
      new File([pdfV1], "DHK_v1.pdf", { type: "application/pdf" }),
      sha256Hex(pdfV1),
    );
    await objectStore.put(
      dhkV2Key,
      new File([pdfV2], "DHK_v2.pdf", { type: "application/pdf" }),
      sha256Hex(pdfV2),
    );
    await objectStore.put(
      dhunKey,
      new File([pngBytes], "DHUN_1.png", { type: "image/png" }),
      sha256Hex(pngBytes),
    );
    await objectStore.put(
      otherKey,
      new File([pdfV1], "DHK_B.pdf", { type: "application/pdf" }),
      sha256Hex(pdfV1),
    );

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      entries: [
        {
          id: dhkV1Id,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_v1.pdf",
          fileSize: pdfV1.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
          objectKey: dhkV1Key,
        },
        {
          id: dhkV2Id,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_v2.pdf",
          fileSize: pdfV2.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-02T08:00:00.000Z",
          objectKey: dhkV2Key,
        },
        {
          id: dhunId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_1.png",
          fileSize: pngBytes.byteLength,
          fileType: "image/png",
          uploadedBy: actor.id,
          createdAt: "2026-12-03T08:00:00.000Z",
          objectKey: dhunKey,
        },
        {
          id: otherClassEntryId,
          classId: classBId,
          kind: "dhk",
          fileName: "DHK_B.pdf",
          fileSize: pdfV1.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-04T08:00:00.000Z",
          objectKey: otherKey,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);

    const removeV1 = await service.remove(actor, {
      classId: classAId.toUpperCase(),
      archiveId: dhkV1Id.toUpperCase(),
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
    });

    expect(removeV1).toEqual({
      ok: true,
      data: { status: "completed", archiveId: dhkV1Id },
    });

    await expect(objectStore.head(dhkV1Key)).resolves.toBeNull();
    await expect(objectStore.head(dhkV2Key)).resolves.not.toBeNull();
    await expect(objectStore.head(dhunKey)).resolves.not.toBeNull();
    await expect(objectStore.head(otherKey)).resolves.not.toBeNull();

    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [
        { id: dhunId, kind: "dhun", fileName: "DHUN_1.png" },
        { id: dhkV2Id, kind: "dhk", fileName: "DHK_v2.pdf" },
      ],
    });
    await expect(service.openPreview(actor, classAId, dhkV1Id)).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });

    const removeV2 = await service.remove(actor, {
      classId: classAId,
      archiveId: dhkV2Id,
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
    });

    expect(removeV2).toEqual({
      ok: true,
      data: { status: "completed", archiveId: dhkV2Id },
    });

    await expect(objectStore.head(dhkV2Key)).resolves.toBeNull();
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: dhunId, kind: "dhun", fileName: "DHUN_1.png" }],
    });
    await expect(service.listHistory(actor, classBId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: otherClassEntryId, kind: "dhk" }],
    });
  });

  it("AC-AR-004.01 AC-AR-004.04 rejects invalid IDs, missing classes, missing entries, and cross-class entry targets without deleting objects", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const classBEntryId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
    const classBKey = `archive/${classBId}/op-cross-class`;
    const missingClassId = "33333333-3333-4333-8333-333333333333";
    const missingArchiveId = "44444444-4444-4444-8444-444444444444";

    await objectStore.put(
      classBKey,
      new File([pdfV1], "DHK_Class_B.pdf", { type: "application/pdf" }),
      sha256Hex(pdfV1),
    );

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      entries: [
        {
          id: classBEntryId,
          classId: classBId,
          kind: "dhk",
          fileName: "DHK_Class_B.pdf",
          fileSize: pdfV1.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
          objectKey: classBKey,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);

    await expect(
      service.remove(actor, {
        classId: "not-a-uuid",
        archiveId: classBEntryId,
        requestId: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });

    await expect(
      service.remove(actor, {
        classId: missingClassId,
        archiveId: classBEntryId,
        requestId: "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: missingArchiveId,
        requestId: "dddddddd-dddd-4ddd-8ddd-ddddddddddd3",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: classBEntryId,
        requestId: "dddddddd-dddd-4ddd-8ddd-ddddddddddd4",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

    await expect(objectStore.head(classBKey)).resolves.not.toBeNull();
    await expect(service.listHistory(actor, classBId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: classBEntryId, fileName: "DHK_Class_B.pdf" }],
    });
  });
});
