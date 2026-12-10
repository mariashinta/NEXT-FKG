import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveHistoryService,
} from "@/modules/archive";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createArchivePreviewGetHandler } from "./preview-handler";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

const classAId = "11111111-1111-4111-8111-111111111111";
const classBId = "22222222-2222-4222-8222-222222222222";
const pdfArchiveId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const jpegArchiveId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const pendingDeleteId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
const otherClassArchiveId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function createTestHandler() {
  const objectStore = new MemoryArchiveObjectStore();
  const pdfBytes = new TextEncoder().encode("%PDF-1.7 private preview payload");
  const jpegBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

  const pdfKey = `archive/${classAId}/${pdfArchiveId}`;
  const jpegKey = `archive/${classAId}/${jpegArchiveId}`;
  const otherKey = `archive/${classBId}/${otherClassArchiveId}`;

  await objectStore.put(
    pdfKey,
    new File([pdfBytes], "DHK_Kelas.pdf", { type: "application/pdf" }),
    sha256Hex(pdfBytes),
  );
  await objectStore.put(
    jpegKey,
    new File([jpegBytes], 'DHUN "2026"\r\nX-Inject:1.jpg', { type: "image/jpeg" }),
    sha256Hex(jpegBytes),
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
        id: pdfArchiveId,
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
        id: jpegArchiveId,
        classId: classAId,
        kind: "dhun",
        fileName: 'DHUN "2026"\r\nX-Inject:1.jpg',
        fileSize: jpegBytes.byteLength,
        fileType: "image/jpeg",
        uploadedBy: actor.id,
        createdAt: "2026-12-02T08:00:00.000Z",
        objectKey: jpegKey,
      },
      {
        id: pendingDeleteId,
        classId: classAId,
        kind: "dhk",
        fileName: "DHK_Pending.pdf",
        fileSize: pdfBytes.byteLength,
        fileType: "application/pdf",
        uploadedBy: actor.id,
        createdAt: "2026-12-03T08:00:00.000Z",
        objectKey: pdfKey,
      },
      {
        id: otherClassArchiveId,
        classId: classBId,
        kind: "dhk",
        fileName: "DHK_Other.pdf",
        fileSize: pdfBytes.byteLength,
        fileType: "application/pdf",
        uploadedBy: actor.id,
        createdAt: "2026-12-04T08:00:00.000Z",
        objectKey: otherKey,
      },
    ],
    pendingDeleteArchiveIds: [pendingDeleteId],
    objectStore,
  });

  const service = createArchiveHistoryService(repository);

  const handler = createArchivePreviewGetHandler({
    authorize: async () => ({ ok: true, administrator: actor }),
    service,
  });

  return { handler, objectStore, pdfBytes, jpegBytes };
}

describe("archive preview route handler", () => {
  it("AC-AR-004.02 serves PDF and image previews with private security headers and sanitized Content-Disposition", async () => {
    const { handler, pdfBytes, jpegBytes } = await createTestHandler();

    const pdfResponse = await handler(
      new Request(`http://localhost/api/classes/${classAId}/archives/${pdfArchiveId}/preview`),
      { params: Promise.resolve({ classId: classAId, archiveId: pdfArchiveId }) },
    );

    expect(pdfResponse.status).toBe(200);
    expect(pdfResponse.headers.get("Content-Type")).toBe("application/pdf");
    expect(pdfResponse.headers.get("Content-Length")).toBe(String(pdfBytes.byteLength));
    expect(pdfResponse.headers.get("Content-Disposition")).toBe('inline; filename="DHK_Kelas.pdf"');
    expect(pdfResponse.headers.get("Cache-Control")).toBe("no-store");
    expect(pdfResponse.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(new Uint8Array(await pdfResponse.arrayBuffer())).toEqual(pdfBytes);

    const jpegResponse = await handler(
      new Request(`http://localhost/api/classes/${classAId}/archives/${jpegArchiveId}/preview`),
      { params: Promise.resolve({ classId: classAId, archiveId: jpegArchiveId }) },
    );

    expect(jpegResponse.status).toBe(200);
    expect(jpegResponse.headers.get("Content-Type")).toBe("image/jpeg");
    expect(jpegResponse.headers.get("Content-Length")).toBe(String(jpegBytes.byteLength));
    expect(jpegResponse.headers.get("Cache-Control")).toBe("no-store");
    expect(jpegResponse.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const jpegDisposition = jpegResponse.headers.get("Content-Disposition") ?? "";

    expect(jpegDisposition.startsWith("inline; filename=")).toBe(true);
    expect(jpegDisposition).not.toMatch(/[\r\n]/);
    expect(jpegDisposition).not.toContain('"2026"');
    expect(jpegDisposition).not.toContain("X-Inject:");
    expect(new Uint8Array(await jpegResponse.arrayBuffer())).toEqual(jpegBytes);
  });

  it("AC-AR-004.01 AC-AR-004.02 rejects unauthenticated, invalid, cross-class, pending-delete, and storage-unavailable requests", async () => {
    const { handler, objectStore } = await createTestHandler();

    const unauthenticatedHandler = createArchivePreviewGetHandler({
      authorize: async () => ({
        ok: false,
        response: Response.json(
          { error: { code: "UNAUTHENTICATED", message: "Sesi tidak berlaku." } },
          { status: 401, headers: { "Cache-Control": "no-store" } },
        ),
      }),
      service: createArchiveHistoryService(new MemoryArchiveRepository()),
    });

    const unauthenticated = await unauthenticatedHandler(
      new Request(`http://localhost/api/classes/${classAId}/archives/${pdfArchiveId}/preview`),
      { params: Promise.resolve({ classId: classAId, archiveId: pdfArchiveId }) },
    );

    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.headers.get("Cache-Control")).toBe("no-store");

    const invalid = await handler(
      new Request(`http://localhost/api/classes/not-uuid/archives/${pdfArchiveId}/preview`),
      { params: Promise.resolve({ classId: "not-uuid", archiveId: pdfArchiveId }) },
    );

    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("Cache-Control")).toBe("no-store");
    expect(await invalid.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });

    const crossClass = await handler(
      new Request(
        `http://localhost/api/classes/${classAId}/archives/${otherClassArchiveId}/preview`,
      ),
      { params: Promise.resolve({ classId: classAId, archiveId: otherClassArchiveId }) },
    );

    expect(crossClass.status).toBe(404);
    expect(crossClass.headers.get("Cache-Control")).toBe("no-store");
    expect(await crossClass.json()).toMatchObject({ error: { code: "NOT_FOUND" } });

    const pendingDelete = await handler(
      new Request(`http://localhost/api/classes/${classAId}/archives/${pendingDeleteId}/preview`),
      { params: Promise.resolve({ classId: classAId, archiveId: pendingDeleteId }) },
    );

    expect(pendingDelete.status).toBe(409);
    expect(pendingDelete.headers.get("Cache-Control")).toBe("no-store");
    expect(await pendingDelete.json()).toMatchObject({
      error: { code: "ARCHIVE_DELETE_PENDING" },
    });

    objectStore.schedule("open", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "SeaweedFS down." },
    });

    const storageDown = await handler(
      new Request(`http://localhost/api/classes/${classAId}/archives/${pdfArchiveId}/preview`),
      { params: Promise.resolve({ classId: classAId, archiveId: pdfArchiveId }) },
    );

    expect(storageDown.status).toBe(503);
    expect(storageDown.headers.get("Cache-Control")).toBe("no-store");
    expect(await storageDown.json()).toMatchObject({ error: { code: "STORAGE_UNAVAILABLE" } });
  });

  it("AC-UMUM.01 rejects non-administrator preview requests before reading archive service", async () => {
    let previewCalls = 0;

    const forbiddenHandler = createArchivePreviewGetHandler({
      authorize: async () => ({
        ok: false,
        response: Response.json(
          { error: { code: "FORBIDDEN", message: "Akses Administrator diperlukan." } },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        ),
      }),
      service: {
        openPreview: async () => {
          previewCalls += 1;

          return { ok: false, error: { code: "UNEXPECTED", message: "Should not run." } };
        },
      },
    });

    const response = await forbiddenHandler(
      new Request(`http://localhost/api/classes/${classAId}/archives/${pdfArchiveId}/preview`),
      { params: Promise.resolve({ classId: classAId, archiveId: pdfArchiveId }) },
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(previewCalls).toBe(0);
  });
});
