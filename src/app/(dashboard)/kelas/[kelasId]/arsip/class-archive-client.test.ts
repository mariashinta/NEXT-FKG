// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "@/modules/archive/client";
import { uploadClassArchive } from "./class-archive-client";

const classId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const archiveId = "33333333-3333-4333-8333-333333333333";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("uploadClassArchive", () => {
  it("AC-AR-001.01 AC-AR-002.01 posts multipart fields with same-origin credentials and maps 201 completed and 202 pending", async () => {
    const file = new File([new TextEncoder().encode("%PDF-1.7 body")], "DHK_Kelas.pdf", {
      type: "application/pdf",
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ data: { status: "completed", archiveId } }, { status: 201 }),
      )
      .mockResolvedValueOnce(
        Response.json({ data: { status: "pending", requestId } }, { status: 202 }),
      );

    vi.stubGlobal("fetch", fetchMock);

    const completed = await uploadClassArchive({
      classId,
      kind: "dhk",
      requestId,
      file,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [firstUrl, firstInit] = fetchMock.mock.calls[0] ?? [];
    expect(firstUrl).toBe(`/api/classes/${classId}/archives`);
    expect(firstInit).toMatchObject({
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
    });
    const sentBody = firstInit?.body;

    if (!(sentBody instanceof FormData)) {
      throw new Error("Expected FormData body in multipart archive upload.");
    }

    expect(sentBody.get("kind")).toBe("dhk");
    expect(sentBody.get("requestId")).toBe(requestId);
    expect(sentBody.get("file")).toBe(file);
    expect([...sentBody.keys()]).toEqual(["kind", "requestId", "file"]);
    expect(completed).toEqual({
      ok: true,
      data: { status: "completed", archiveId },
    });

    const pending = await uploadClassArchive({
      classId,
      kind: "dhun",
      requestId,
      file,
    });

    expect(pending).toEqual({
      ok: true,
      data: { status: "pending", requestId },
    });
  });

  it("AC-AR-001.02 AC-AR-001.03 AC-AR-002.02 SEC-01 maps server JSON errors, non-JSON status fallbacks, gateway failures, invalid success payloads, aborted streams, and network failures", async () => {
    const file = new File([new TextEncoder().encode("%PDF-1.7 body")], "DHK_Kelas.pdf", {
      type: "application/pdf",
    });

    const abortedResponse = new Response("{invalid-json", { status: 201 });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          {
            error: {
              code: "UNSUPPORTED_FILE_TYPE",
              message:
                "Isi berkas tidak sesuai format. Gunakan berkas PDF, JPG, JPEG, atau PNG dengan ukuran maksimal 5 MB.",
            },
          },
          { status: 415 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          {
            error: {
              code: "STORAGE_UNAVAILABLE",
              message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
            },
          },
          { status: 503 },
        ),
      )
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(new Response("Payload too large", { status: 413 }))
      .mockResolvedValueOnce(new Response("Gateway timeout", { status: 504 }))
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "GATEWAY_TIMEOUT", message: "Gateway timeout" } },
          { status: 504 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json({ error: { code: "BAD_GATEWAY", message: "Bad gateway" } }, { status: 502 }),
      )
      .mockResolvedValueOnce(Response.json({ data: { status: "unexpected" } }, { status: 201 }))
      .mockResolvedValueOnce(abortedResponse)
      .mockRejectedValueOnce(new Error("Network error"));

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      uploadClassArchive({ classId, kind: "dhk", requestId, file }),
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "UNSUPPORTED_FILE_TYPE",
        message: expect.stringContaining("5 MB"),
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "STORAGE_UNAVAILABLE",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi Administrator berakhir. Masuk kembali.",
      },
    });

    await expect(
      uploadClassArchive({ classId, kind: "dhk", requestId, file }),
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "FILE_TOO_LARGE",
        message: expect.stringContaining("5 MB"),
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "UPLOAD_RESULT_UNKNOWN",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "UPLOAD_RESULT_UNKNOWN",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "UPLOAD_RESULT_UNKNOWN",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "UPLOAD_RESULT_UNKNOWN",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "UPLOAD_RESULT_UNKNOWN",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    });

    await expect(uploadClassArchive({ classId, kind: "dhk", requestId, file })).resolves.toEqual({
      ok: false,
      error: {
        code: "UPLOAD_RESULT_UNKNOWN",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    });
  });
});
