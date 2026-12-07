import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveHistoryService,
} from "./index";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

const classAId = "11111111-1111-4111-8111-111111111111";
const classBId = "22222222-2222-4222-8222-222222222222";
const emptyClassId = "44444444-4444-4444-8444-444444444444";
const missingClassId = "33333333-3333-4333-8333-333333333333";

const dhkOldId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const dhkNewId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const dhunSameTimeLowId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const dhunSameTimeHighId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
const otherClassEntryId = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

describe("archive history service", () => {
  it("AC-AR-003.05 AC-AR-004.01 lists target class history newest-first including multiple kinds and pending deletes without objectKey", async () => {
    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }, { id: emptyClassId }],
      entries: [
        {
          id: dhkOldId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_v1.pdf",
          fileSize: 1024,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
          objectKey: `archive/${classAId}/op-1`,
        },
        {
          id: dhunSameTimeLowId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_UTS.jpg",
          fileSize: 2048,
          fileType: "image/jpeg",
          uploadedBy: actor.id,
          createdAt: "2026-12-02T09:00:00.000Z",
          objectKey: `archive/${classAId}/op-2`,
        },
        {
          id: dhunSameTimeHighId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_UAS.png",
          fileSize: 4096,
          fileType: "image/png",
          uploadedBy: actor.id,
          createdAt: "2026-12-02T09:00:00.000Z",
          objectKey: `archive/${classAId}/op-3`,
        },
        {
          id: dhkNewId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_v2.pdf",
          fileSize: 3072,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-03T10:00:00.000Z",
          objectKey: `archive/${classAId}/op-4`,
        },
        {
          id: otherClassEntryId,
          classId: classBId,
          kind: "dhk",
          fileName: "DHK_Kelas_B.pdf",
          fileSize: 1500,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-04T10:00:00.000Z",
          objectKey: `archive/${classBId}/op-5`,
        },
      ],
      pendingDeleteArchiveIds: [dhkNewId],
    });

    const service = createArchiveHistoryService(repository);
    const result = await service.listHistory(actor, classAId);

    expect(result).toEqual({
      ok: true,
      data: [
        {
          id: dhkNewId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_v2.pdf",
          fileSize: 3072,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-03T10:00:00.000Z",
        },
        {
          id: dhunSameTimeHighId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_UAS.png",
          fileSize: 4096,
          fileType: "image/png",
          uploadedBy: actor.id,
          createdAt: "2026-12-02T09:00:00.000Z",
        },
        {
          id: dhunSameTimeLowId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_UTS.jpg",
          fileSize: 2048,
          fileType: "image/jpeg",
          uploadedBy: actor.id,
          createdAt: "2026-12-02T09:00:00.000Z",
        },
        {
          id: dhkOldId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_v1.pdf",
          fileSize: 1024,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
        },
      ],
    });

    await expect(service.listHistory(actor, emptyClassId)).resolves.toEqual({ ok: true, data: [] });
    await expect(service.listHistory(actor, "not-a-uuid")).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    await expect(service.listHistory(actor, missingClassId)).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("AC-AR-004.01 AC-AR-004.02 opens PDF/image preview streams and refuses cross-class, pending-delete, and failed storage calls", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const pdfBytes = new TextEncoder().encode("%PDF-1.7 preview-file");
    const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const pdfKey = `archive/${classAId}/op-pdf`;
    const pngKey = `archive/${classAId}/op-png`;
    const otherKey = `archive/${classBId}/op-other`;

    await objectStore.put(
      pdfKey,
      new File([pdfBytes], "DHK_Kelas.pdf", { type: "application/pdf" }),
      sha256Hex(pdfBytes),
    );
    await objectStore.put(
      pngKey,
      new File([pngBytes], "DHUN_Scan.png", { type: "image/png" }),
      sha256Hex(pngBytes),
    );
    await objectStore.put(
      otherKey,
      new File([pdfBytes], "DHK_Other.pdf", { type: "application/pdf" }),
      sha256Hex(pdfBytes),
    );

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      entries: [
        {
          id: dhkOldId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_Kelas.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
          objectKey: pdfKey,
        },
        {
          id: dhunSameTimeHighId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_Scan.png",
          fileSize: pngBytes.byteLength,
          fileType: "image/png",
          uploadedBy: actor.id,
          createdAt: "2026-12-02T09:00:00.000Z",
          objectKey: pngKey,
        },
        {
          id: otherClassEntryId,
          classId: classBId,
          kind: "dhk",
          fileName: "DHK_Other.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-03T10:00:00.000Z",
          objectKey: otherKey,
        },
      ],
      pendingDeleteArchiveIds: [dhunSameTimeHighId],
      objectStore,
    });

    const service = createArchiveHistoryService(repository);

    const opened = await service.openPreview(actor, classAId, dhkOldId);

    expect(opened.ok).toBe(true);

    if (!opened.ok) throw new Error("Expected preview stream.");

    expect(opened.data.contentType).toBe("application/pdf");
    expect(opened.data.fileName).toBe("DHK_Kelas.pdf");
    expect(opened.data.size).toBe(pdfBytes.byteLength);
    expect(new Uint8Array(await new Response(opened.data.stream).arrayBuffer())).toEqual(pdfBytes);

    await expect(service.openPreview(actor, classAId, otherClassEntryId)).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });

    await expect(service.openPreview(actor, classAId, dhunSameTimeHighId)).resolves.toMatchObject({
      ok: false,
      error: { code: "ARCHIVE_DELETE_PENDING" },
    });

    await expect(service.openPreview(actor, "bad-id", dhkOldId)).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });

    objectStore.schedule("open", {
      failWith: { code: "TIMEOUT", message: "Batas waktu storage habis." },
    });

    await expect(service.openPreview(actor, classAId, dhkOldId)).resolves.toMatchObject({
      ok: false,
      error: { code: "STORAGE_UNAVAILABLE" },
    });
  });
});
