// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportReport } from "@/modules/master-data";
import { MasterDataImportScreen } from "@/components/master-data-import-screen";

const mixedReport: ImportReport = {
  inserted: 2,
  failed: 2,
  issues: [
    { row: 3, field: "nim", message: "NIM sudah terdaftar." },
    { row: 4, field: "nim", message: "NIM wajib diisi." },
  ],
};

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

function renderScreen(): void {
  render(<MasterDataImportScreen />);
}

describe("Student import screen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
  });

  it("AC-MD-005.01 offers CSV and XLSX student template downloads", () => {
    renderScreen();

    expect(screen.getByRole("link", { name: "Unduh templat Excel" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/student/template?format=xlsx",
    );
    expect(screen.getByRole("link", { name: "Unduh templat CSV" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/student/template?format=csv",
    );
  });

  it("AC-MD-005.02 sends the selected file to the student import API", async () => {
    const user = userEvent.setup();
    const file = new File(["student rows"], "mahasiswa.csv", { type: "text/csv" });
    const request = stubImportResponse({ data: mixedReport });

    renderScreen();
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(request).toHaveBeenCalledOnce();
    const [url, options] = request.mock.calls[0];
    expect(url).toBe("/api/master-data/imports/student");
    expect(options?.method).toBe("POST");
    expect(options?.body).toBeInstanceOf(FormData);

    if (!(options?.body instanceof FormData))
      throw new Error("Import body must be multipart form data.");

    expect(options.body.get("file")).toMatchObject({ name: "mahasiswa.csv" });
    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
  });

  it("AC-MD-005.02, AC-MD-005.03, and AC-MD-005.05 show mixed import counts and row reasons", async () => {
    const user = userEvent.setup();
    stubImportResponse({ data: mixedReport });
    const file = new File(["student rows"], "mahasiswa.csv", { type: "text/csv" });

    renderScreen();
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
    expect(screen.getByText("2 baris gagal")).toBeVisible();

    const duplicateRow = screen.getByRole("row", { name: /3 NIM NIM sudah terdaftar/ });
    const missingRow = screen.getByRole("row", { name: /4 NIM NIM wajib diisi/ });
    expect(within(duplicateRow).getByText("NIM sudah terdaftar.")).toBeVisible();
    expect(within(missingRow).getByText("NIM wajib diisi.")).toBeVisible();
  });

  it.each([
    "Kolom wajib tidak lengkap atau berulang.",
    "Berkas impor rusak atau tidak dapat dibaca.",
  ])("AC-MD-005.04 explains how to fix the rejected file: %s", async (errorMessage) => {
    const user = userEvent.setup();
    stubImportResponse({ error: { code: "VALIDATION_ERROR", message: errorMessage } }, 400);
    const file = new File(["nim,nama"], "mahasiswa.csv", { type: "text/csv" });

    renderScreen();
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(errorMessage);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Periksa templat dan pastikan semua kolom wajib tersedia.",
    );
  });

  it("AC-MD-005.04 and AC-MD-007.04 reject an unsupported import file before submission", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const request = stubImportResponse({ data: mixedReport });
    const file = new File(["data"], "mahasiswa.pdf", { type: "application/pdf" });

    renderScreen();
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);

    expect(screen.getByRole("alert")).toHaveTextContent("Gunakan berkas CSV atau XLSX.");
    expect(request).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Impor data" })).toBeDisabled();
  });

  it("announces processing while a selected student file is being imported", async () => {
    const user = userEvent.setup();
    let completeImport: ((response: Response) => void) | undefined;

    const request = vi.fn<typeof fetch>(
      () =>
        new Promise((resolve) => {
          completeImport = resolve;
        }),
    );

    vi.stubGlobal("fetch", request);

    const file = new File(["student rows"], "mahasiswa.xlsx");

    renderScreen();
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(screen.getByRole("status")).toHaveTextContent("Memproses berkas mahasiswa...");
    expect(screen.getByRole("button", { name: "Memproses..." })).toBeDisabled();

    completeImport?.(importResponse({ data: mixedReport }));
    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
  });

  it("disables the file picker while a student import is pending", async () => {
    const user = userEvent.setup();
    let completeImport: ((response: Response) => void) | undefined;

    const request = vi.fn<typeof fetch>(
      () =>
        new Promise((resolve) => {
          completeImport = resolve;
        }),
    );

    vi.stubGlobal("fetch", request);

    const file = new File(["student rows"], "mahasiswa.csv", { type: "text/csv" });
    const replacement = new File(["other rows"], "mahasiswa-lain.csv", { type: "text/csv" });

    renderScreen();
    const picker = screen.getByLabelText("Berkas mahasiswa");
    await user.upload(picker, file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(picker).toBeDisabled();
    await user.upload(picker, replacement);
    expect(screen.getByText("mahasiswa.csv")).toBeVisible();

    completeImport?.(importResponse({ data: mixedReport }));
  });

  it("ignores a dropped replacement file while a student import is pending", async () => {
    const user = userEvent.setup();
    let completeImport: ((response: Response) => void) | undefined;

    const request = vi.fn<typeof fetch>(
      () =>
        new Promise((resolve) => {
          completeImport = resolve;
        }),
    );

    vi.stubGlobal("fetch", request);

    const file = new File(["student rows"], "mahasiswa.csv", { type: "text/csv" });
    const replacement = new File(["other rows"], "mahasiswa-lain.csv", { type: "text/csv" });

    renderScreen();
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    const dropTarget = screen.getByText("Seret berkas ke sini atau pilih berkas").parentElement;

    if (!dropTarget) throw new Error("Import drop target must exist.");

    const files: FileList = {
      0: replacement,
      length: 1,
      item: (index: number) => (index === 0 ? replacement : null),
      [Symbol.iterator]: () => [replacement][Symbol.iterator](),
    };

    const dataTransfer: Pick<DataTransfer, "files"> = { files };
    fireEvent.drop(dropTarget, { dataTransfer });

    expect(screen.getByText("mahasiswa.csv")).toBeVisible();
    expect(screen.queryByText("mahasiswa-lain.csv")).not.toBeInTheDocument();

    completeImport?.(importResponse({ data: mixedReport }));
  });

  it("allows retrying the selected student file after a network failure", async () => {
    const user = userEvent.setup();

    const request = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("network unavailable"))
      .mockResolvedValueOnce(importResponse({ data: mixedReport }));

    vi.stubGlobal("fetch", request);

    const file = new File(["student rows"], "mahasiswa.csv", { type: "text/csv" });

    renderScreen();
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Impor tidak dapat diproses.");
    expect(screen.getByRole("button", { name: "Impor data" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(request).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
  });
});
