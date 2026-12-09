// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildArchiveSummaryExportUrl,
  buildArchiveSummaryPageHref,
  fetchArchiveSummaryExport,
} from "./archive-summary-client";

const semesterId = "11111111-1111-4111-8111-111111111111";
const programId = "22222222-2222-4222-8222-222222222222";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Archive summary client helpers", () => {
  it("AC-AR-005.01 AC-AR-005.04 builds scoped page and export URLs for active semester and program filters", () => {
    expect(buildArchiveSummaryPageHref({})).toBe("/arsip/verifikasi");
    expect(buildArchiveSummaryPageHref({ semesterId })).toBe(
      `/arsip/verifikasi?semesterId=${semesterId}`,
    );
    expect(buildArchiveSummaryPageHref({ semesterId, programId })).toBe(
      `/arsip/verifikasi?semesterId=${semesterId}&programId=${programId}`,
    );

    expect(buildArchiveSummaryExportUrl({})).toBe("/api/archive/summary/export");
    expect(buildArchiveSummaryExportUrl({ programId })).toBe(
      `/api/archive/summary/export?programId=${programId}`,
    );
    expect(buildArchiveSummaryExportUrl({ semesterId, programId })).toBe(
      `/api/archive/summary/export?semesterId=${semesterId}&programId=${programId}`,
    );
  });

  it("AC-AR-005.04 AC-AR-005.05 downloads valid scoped CSV export and resolves attachment filename", async () => {
    const csvContent = "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n";

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="rekap-arsip.csv"',
        },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    const createdUrls: string[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      const nextUrl = `blob:https://127.0.0.1/export-${createdUrls.length + 1}`;
      createdUrls.push(nextUrl);

      return nextUrl;
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    const exportUrl = buildArchiveSummaryExportUrl({ semesterId, programId });
    const result = await fetchArchiveSummaryExport(exportUrl);

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(exportUrl, {
      cache: "no-store",
      credentials: "same-origin",
    });
    expect(createdUrls).toEqual(["blob:https://127.0.0.1/export-1"]);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("AC-AR-005.04 SEC-01 maps redirected, HTML, empty, JSON error, and network failures safely", async () => {
    const redirectedResponse = new Response("<html>Login</html>", { status: 200 });
    Object.defineProperty(redirectedResponse, "redirected", { value: true });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(redirectedResponse)
      .mockResolvedValueOnce(
        new Response("<html>Unexpected</html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      )
      .mockResolvedValueOnce(
        new Response("", {
          status: 200,
          headers: { "Content-Type": "text/csv; charset=utf-8" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: "DEPENDENCY_UNAVAILABLE", message: "Snapshot belum siap." },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockRejectedValueOnce(new Error("network down"));

    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchArchiveSummaryExport("/api/archive/summary/export")).resolves.toEqual({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Sesi Administrator berakhir. Masuk kembali." },
    });
    await expect(fetchArchiveSummaryExport("/api/archive/summary/export")).resolves.toEqual({
      ok: false,
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Rekap arsip belum dapat diekspor. Coba lagi.",
      },
    });
    await expect(fetchArchiveSummaryExport("/api/archive/summary/export")).resolves.toEqual({
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Berkas rekap arsip kosong. Coba lagi." },
    });
    await expect(fetchArchiveSummaryExport("/api/archive/summary/export")).resolves.toEqual({
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE", message: "Snapshot belum siap." },
    });
    await expect(fetchArchiveSummaryExport("/api/archive/summary/export")).resolves.toEqual({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Sesi Administrator berakhir. Masuk kembali." },
    });
    await expect(fetchArchiveSummaryExport("/api/archive/summary/export")).resolves.toEqual({
      ok: false,
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Rekap arsip belum dapat diekspor. Coba lagi.",
      },
    });
  });
});
