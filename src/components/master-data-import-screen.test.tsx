// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportReport } from "@/modules/master-data";
import { MasterDataImportScreen } from "./master-data-import-screen";

type ImportResponseBody = { data: ImportReport } | { error: { code: string; message: string } };

function importResponse(body: ImportResponseBody, status = 200): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}

function stubImportResponse(
  body: ImportResponseBody,
  status = 200,
): ReturnType<typeof vi.fn<typeof fetch>> {
  const request = vi.fn<typeof fetch>(async () => importResponse(body, status));
  vi.stubGlobal("fetch", request);

  return request;
}

function renderLecturerImportScreen(): void {
  render(<MasterDataImportScreen kind="lecturer" />);
}

describe("Lecturer import screen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
  });

  it("AC-MD-007.01 offers CSV and XLSX templates with the required lecturer columns", () => {
    renderLecturerImportScreen();

    expect(screen.getByText("Kolom wajib dosen: NIP, nama, dan departemen.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Unduh templat Excel" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/lecturer/template?format=xlsx",
    );
    expect(screen.getByRole("link", { name: "Unduh templat CSV" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/lecturer/template?format=csv",
    );
  });

  it("AC-MD-007.02 uploads a lecturer file and shows the successful row count", async () => {
    const user = userEvent.setup();
    const request = stubImportResponse({ data: { inserted: 1, failed: 0, issues: [] } });
    const file = new File(["lecturer rows"], "dosen.csv", { type: "text/csv" });

    renderLecturerImportScreen();
    await user.upload(screen.getByLabelText("Berkas dosen"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0][0]).toBe("/api/master-data/imports/lecturer");
    expect(await screen.findByText("1 baris berhasil diimpor")).toBeVisible();
    expect(screen.getByText("Semua baris berhasil diimpor.")).toBeVisible();
  });

  it("AC-MD-007.02 announces processing while a lecturer file is being imported", async () => {
    const user = userEvent.setup();
    let completeImport: ((response: Response) => void) | undefined;

    const request = vi.fn<typeof fetch>(
      () =>
        new Promise((resolve) => {
          completeImport = resolve;
        }),
    );

    vi.stubGlobal("fetch", request);
    const file = new File(["lecturer rows"], "dosen.csv", { type: "text/csv" });

    renderLecturerImportScreen();
    const picker = screen.getByLabelText("Berkas dosen");
    await user.upload(picker, file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(screen.getByRole("status")).toHaveTextContent("Memproses berkas dosen...");
    expect(picker).toBeDisabled();
    expect(screen.getByRole("button", { name: "Memproses..." })).toBeDisabled();

    completeImport?.(importResponse({ data: { inserted: 1, failed: 0, issues: [] } }));
    expect(await screen.findByText("1 baris berhasil diimpor")).toBeVisible();
  });

  it("AC-MD-007.03 shows duplicate NIP failures with the source row and reason", async () => {
    const user = userEvent.setup();
    stubImportResponse({
      data: {
        inserted: 1,
        failed: 1,
        issues: [{ row: 3, field: "nip", message: "NIP sudah terdaftar." }],
      },
    });
    const file = new File(["lecturer rows"], "dosen.csv", { type: "text/csv" });

    renderLecturerImportScreen();
    await user.upload(screen.getByLabelText("Berkas dosen"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(await screen.findByText("1 baris berhasil diimpor")).toBeVisible();
    expect(screen.getByText("1 baris gagal")).toBeVisible();
    const failedRow = screen.getByRole("row", { name: /3 NIP NIP sudah terdaftar/ });
    expect(within(failedRow).getByText("NIP sudah terdaftar.")).toBeVisible();
  });

  it.each([
    "Kolom wajib tidak lengkap atau berulang.",
    "Berkas impor rusak atau tidak dapat dibaca.",
  ])("AC-MD-007.04 explains a rejected lecturer file: %s", async (errorMessage) => {
    const user = userEvent.setup();
    stubImportResponse({ error: { code: "VALIDATION_ERROR", message: errorMessage } }, 400);
    const file = new File(["nip,nama"], "dosen.csv", { type: "text/csv" });

    renderLecturerImportScreen();
    await user.upload(screen.getByLabelText("Berkas dosen"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(errorMessage);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Periksa templat dan pastikan semua kolom wajib tersedia.",
    );
  });

  it("AC-MD-007.04 rejects an unsupported lecturer file before submission", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const request = stubImportResponse({ data: { inserted: 0, failed: 0, issues: [] } });
    const file = new File(["data"], "dosen.pdf", { type: "application/pdf" });

    renderLecturerImportScreen();
    await user.upload(screen.getByLabelText("Berkas dosen"), file);

    expect(screen.getByRole("alert")).toHaveTextContent("Gunakan berkas CSV atau XLSX.");
    expect(request).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Impor data" })).toBeDisabled();
  });
});
