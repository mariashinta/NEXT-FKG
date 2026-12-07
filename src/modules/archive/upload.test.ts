import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import {
  MAX_ARCHIVE_BYTES,
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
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
const classBId = "22222222-2222-4222-8222-222222222222";
const missingClassId = "33333333-3333-4333-8333-333333333333";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 dhk upload payload");
const pdfV2Bytes = new TextEncoder().encode("%PDF-1.7 dhk version 2 payload");
const jpegBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

describe("archive upload service", () => {
  it("AC-AR-001.01 AC-AR-001.04 AC-AR-002.01 AC-AR-002.03 AC-AR-002.04 stores valid DHK and DHUN files under server keys, sanitizes filenames, and isolates per class", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      objectStore,
    });

    const service = createArchiveService(repository);

    const dhkRequestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const dhunRequestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";

    const dhkUpload = await service.upload(actor, {
      classId: classAId.toUpperCase(),
      kind: "dhk",
      requestId: dhkRequestId.toUpperCase(),
      file: new File([pdfBytes], "../../fakepath\\DHK\r\nKelas A.PDF", {
        type: "application/pdf",
      }),
    });

    expect(dhkUpload.ok).toBe(true);

    if (!dhkUpload.ok || dhkUpload.data.status !== "completed") {
      throw new Error("Expected completed DHK upload.");
    }

    const dhkArchiveId = dhkUpload.data.archiveId;
    const expectedDhkKey = `archive/${classAId}/${dhkRequestId}`;

    await expect(objectStore.head(expectedDhkKey)).resolves.toEqual({
      sizeBytes: pdfBytes.byteLength,
      contentSha256: sha256Hex(pdfBytes),
      contentType: "application/pdf",
    });

    const dhunUpload = await service.upload(actor, {
      classId: classAId,
      kind: "dhun",
      requestId: dhunRequestId,
      file: new File([jpegBytes], "DHUN_Kelas_A.jpg", { type: "image/jpeg" }),
    });

    expect(dhunUpload.ok).toBe(true);

    if (!dhunUpload.ok || dhunUpload.data.status !== "completed") {
      throw new Error("Expected completed DHUN upload.");
    }

    const dhunArchiveId = dhunUpload.data.archiveId;

    expect(dhunArchiveId).not.toBe(dhkArchiveId);

    const classAHistory = await service.listHistory(actor, classAId);

    expect(classAHistory).toMatchObject({
      ok: true,
      data: [
        {
          id: dhunArchiveId,
          classId: classAId,
          kind: "dhun",
          fileName: "DHUN_Kelas_A.jpg",
          fileSize: jpegBytes.byteLength,
          fileType: "image/jpeg",
          uploadedBy: actor.id,
        },
        {
          id: dhkArchiveId,
          classId: classAId,
          kind: "dhk",
          fileName: "DHKKelas A.PDF",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
        },
      ],
    });

    await expect(service.listHistory(actor, classBId)).resolves.toEqual({ ok: true, data: [] });

    const preview = await service.openPreview(actor, classAId, dhkArchiveId);

    expect(preview.ok).toBe(true);

    if (!preview.ok) throw new Error("Expected preview for uploaded DHK.");

    expect(new Uint8Array(await new Response(preview.data.stream).arrayBuffer())).toEqual(pdfBytes);
  });

  it("AC-AR-004.03 keeps earlier archive versions intact and searchable when uploading a new version of the same kind", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);

    const firstUpload = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      file: new File([pdfBytes], "DHK_v1.pdf", { type: "application/pdf" }),
    });

    const secondUpload = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
      file: new File([pdfV2Bytes], `${"A".repeat(260)}.pdf`, { type: "application/pdf" }),
    });

    if (
      !firstUpload.ok ||
      firstUpload.data.status !== "completed" ||
      !secondUpload.ok ||
      secondUpload.data.status !== "completed"
    ) {
      throw new Error("Expected both archive versions to complete.");
    }

    const history = await service.listHistory(actor, classAId);

    expect(history).toMatchObject({
      ok: true,
      data: [
        { id: secondUpload.data.archiveId, kind: "dhk", fileName: `${"A".repeat(251)}.pdf` },
        { id: firstUpload.data.archiveId, kind: "dhk", fileName: "DHK_v1.pdf" },
      ],
    });

    const oldPreview = await service.openPreview(actor, classAId, firstUpload.data.archiveId);
    const newPreview = await service.openPreview(actor, classAId, secondUpload.data.archiveId);

    if (!oldPreview.ok || !newPreview.ok) {
      throw new Error("Expected both old and new versions to remain previewable.");
    }

    expect(new Uint8Array(await new Response(oldPreview.data.stream).arrayBuffer())).toEqual(
      pdfBytes,
    );
    expect(new Uint8Array(await new Response(newPreview.data.stream).arrayBuffer())).toEqual(
      pdfV2Bytes,
    );
  });

  it("AC-AR-001.02 AC-AR-002.02 rejects invalid files, oversized payloads, mismatched signatures, and missing classes without side effects", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);

    const exactLimitBytes = new Uint8Array(MAX_ARCHIVE_BYTES);
    exactLimitBytes.set(pdfBytes, 0);

    const exactUpload = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      file: new File([exactLimitBytes], "DHK_Exact_5MB.pdf", { type: "application/pdf" }),
    });

    expect(exactUpload.ok).toBe(true);

    const oversized = await service.upload(actor, {
      classId: classAId,
      kind: "dhun",
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
      file: new File([new Uint8Array(MAX_ARCHIVE_BYTES + 1)], "DHUN_Over.pdf", {
        type: "application/pdf",
      }),
    });

    expect(oversized).toMatchObject({
      ok: false,
      error: { code: "FILE_TOO_LARGE", message: expect.stringContaining("5 MB") },
    });

    const emptyFile = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
      file: new File([], "empty.pdf", { type: "application/pdf" }),
    });

    expect(emptyFile).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: expect.stringContaining("5 MB") },
    });

    const disguisedPdf = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc4",
      file: new File([pngBytes], "fake.pdf", { type: "application/pdf" }),
    });

    expect(disguisedPdf).toMatchObject({
      ok: false,
      error: {
        code: "UNSUPPORTED_FILE_TYPE",
        message: expect.stringMatching(/PDF.*PNG.*5 MB/),
      },
    });

    const wrongExtension = await service.upload(actor, {
      classId: classAId,
      kind: "dhun",
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc5",
      file: new File([pngBytes], "scan.jpg", { type: "image/png" }),
    });

    expect(wrongExtension).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_FILE_TYPE", message: expect.stringContaining("5 MB") },
    });

    const dotOnlyName = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc6",
      file: new File([pdfBytes], "../../.pdf", { type: "application/pdf" }),
    });

    expect(dotOnlyName).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_FILE_TYPE" },
    });

    const missingClass = await service.upload(actor, {
      classId: missingClassId,
      kind: "dhk",
      requestId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc7",
      file: new File([pdfBytes], "DHK.pdf", { type: "application/pdf" }),
    });

    expect(missingClass).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

    const invalidUuid = await service.upload(actor, {
      classId: "bad-class",
      kind: "dhk",
      requestId: "bad-request",
      file: new File([pdfBytes], "DHK.pdf", { type: "application/pdf" }),
    });

    expect(invalidUuid).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });

    await expect(
      objectStore.head(`archive/${classAId}/cccccccc-cccc-4ccc-8ccc-ccccccccccc2`),
    ).resolves.toBeNull();
    await expect(
      objectStore.head(`archive/${classAId}/cccccccc-cccc-4ccc-8ccc-ccccccccccc4`),
    ).resolves.toBeNull();

    const history = await service.listHistory(actor, classAId);

    expect(history.ok && history.data).toHaveLength(1);
  });
});
