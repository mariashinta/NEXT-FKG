// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { loadClassArchivePreview } from "./class-archive-client";

const classId = "11111111-1111-4111-8111-111111111111";
const archiveId = "33333333-3333-4333-8333-333333333333";
const secondArchiveId = "44444444-4444-4444-8444-444444444444";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("loadClassArchivePreview", () => {
  it("AC-AR-004.02 fetches private PDF and image previews with same-origin credentials and returns revocable blob URLs", async () => {
    const pdfBytes = new TextEncoder().encode("%PDF-1.7 preview bytes");
    const jpegBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(pdfBytes, {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(jpegBytes, {
          status: 200,
          headers: { "Content-Type": "image/jpeg" },
        }),
      );

    vi.stubGlobal("fetch", fetchMock);

    const createdBlobs: Blob[] = [];

    const createObjectUrlSpy = vi.fn<(object: Blob | MediaSource) => string>((object) => {
      if (object instanceof Blob) createdBlobs.push(object);

      return `blob:https://127.0.0.1/preview-${createdBlobs.length}`;
    });

    const revokeObjectUrlSpy = vi.fn<(url: string) => void>();

    vi.spyOn(URL, "createObjectURL").mockImplementation(createObjectUrlSpy);
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(revokeObjectUrlSpy);

    const pdfResult = await loadClassArchivePreview({
      classId,
      archiveId,
      fileType: "application/pdf",
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `/api/classes/${classId}/archives/${archiveId}/preview`,
      { cache: "no-store", credentials: "same-origin" },
    );
    expect(pdfResult).toMatchObject({
      ok: true,
      data: {
        url: "blob:https://127.0.0.1/preview-1",
        contentType: "application/pdf",
      },
    });
    expect(createdBlobs[0]?.type).toBe("application/pdf");
    expect(createdBlobs[0]?.size).toBe(pdfBytes.byteLength);

    if (!pdfResult.ok) throw new Error("Expected PDF preview result to succeed.");

    pdfResult.data.revoke?.();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:https://127.0.0.1/preview-1");

    const imageResult = await loadClassArchivePreview({
      classId,
      archiveId: secondArchiveId,
      fileType: "image/jpeg",
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `/api/classes/${classId}/archives/${secondArchiveId}/preview`,
      { cache: "no-store", credentials: "same-origin" },
    );
    expect(imageResult).toMatchObject({
      ok: true,
      data: {
        url: "blob:https://127.0.0.1/preview-2",
        contentType: "image/jpeg",
      },
    });
    expect(createdBlobs[1]?.type).toBe("image/jpeg");
    expect(createdBlobs[1]?.size).toBe(jpegBytes.byteLength);
  });

  it("AC-AR-004.02 SEC-01 SEC-08 maps JSON error envelopes, non-JSON status fallbacks, login redirects, HTML responses, empty blobs, and network rejections", async () => {
    const redirectedLoginResponse = new Response("<html>Login</html>", {
      status: 200,
      headers: { "Content-Type": "text/html" },
    });

    Object.defineProperty(redirectedLoginResponse, "redirected", { value: true });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          {
            error: {
              code: "UNAUTHENTICATED",
              message: "Sesi tidak berlaku. Silakan masuk kembali.",
            },
          },
          { status: 401 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          {
            error: {
              code: "ARCHIVE_DELETE_PENDING",
              message: "Penghapusan berkas arsip sedang diperiksa.",
            },
          },
          { status: 409 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "NOT_FOUND", message: "Kelas atau berkas arsip tidak ditemukan." } },
          { status: 404 },
        ),
      )
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(new Response("Forbidden", { status: 403 }))
      .mockResolvedValueOnce(new Response("Conflict", { status: 409 }))
      .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }))
      .mockResolvedValueOnce(redirectedLoginResponse)
      .mockResolvedValueOnce(
        new Response("<html>Error page</html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array(), {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        }),
      )
      .mockRejectedValueOnce(new Error("Connection reset"));

    vi.stubGlobal("fetch", fetchMock);

    const createObjectUrlSpy = vi.spyOn(URL, "createObjectURL");

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi tidak berlaku. Silakan masuk kembali.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "ARCHIVE_DELETE_PENDING",
        message: "Penghapusan berkas arsip sedang diperiksa.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "Kelas atau berkas arsip tidak ditemukan.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi Administrator berakhir. Masuk kembali.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Akses pratinjau arsip ditolak.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "ARCHIVE_DELETE_PENDING",
        message: "Penghapusan berkas arsip sedang diperiksa.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "STORAGE_UNAVAILABLE",
        message: "Berkas arsip tidak dapat dibuka. Coba lagi.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi Administrator berakhir. Masuk kembali.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "STORAGE_UNAVAILABLE",
        message: "Berkas arsip tidak dapat dibuka. Coba lagi.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "STORAGE_UNAVAILABLE",
        message: "Berkas arsip tidak dapat dibuka. Coba lagi.",
      },
    });

    await expect(
      loadClassArchivePreview({ classId, archiveId, fileType: "application/pdf" }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "STORAGE_UNAVAILABLE",
        message: "Berkas arsip tidak dapat dibuka. Coba lagi.",
      },
    });

    expect(createObjectUrlSpy).not.toHaveBeenCalled();
  });
});
