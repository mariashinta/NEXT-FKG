// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportReport } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import { MasterDataImportScreen } from "@/components/master-data-import-screen";
import type { MasterDataImportScreenProps } from "@/components/master-data-import-screen";

const mixedReport: ImportReport = {
  inserted: 2,
  failed: 2,
  issues: [
    { row: 3, field: "nim", message: "NIM sudah terdaftar." },
    { row: 4, field: "nim", message: "NIM wajib diisi." },
  ],
};

function renderScreen(
  onImport: MasterDataImportScreenProps["onImport"] = async () => success(mixedReport),
): void {
  render(<MasterDataImportScreen onImport={onImport} />);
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

    const request = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ data: mixedReport }), {
          headers: { "Content-Type": "application/json" },
        }),
    );

    vi.stubGlobal("fetch", request);
    render(<MasterDataImportScreen />);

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
    expect(screen.getByText("2 baris berhasil diimpor")).toBeVisible();
  });

  it("AC-MD-005.02, AC-MD-005.03, and AC-MD-005.05 show mixed import counts and row reasons", async () => {
    const user = userEvent.setup();

    const onImport = vi.fn<NonNullable<MasterDataImportScreenProps["onImport"]>>(async () =>
      success(mixedReport),
    );

    const file = new File(["student rows"], "mahasiswa.csv", { type: "text/csv" });

    renderScreen(onImport);
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(onImport).toHaveBeenCalledWith(file);
    expect(screen.getByText("2 baris berhasil diimpor")).toBeVisible();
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

    const onImport = vi.fn<NonNullable<MasterDataImportScreenProps["onImport"]>>(async () =>
      failure("VALIDATION_ERROR", errorMessage),
    );

    const file = new File(["nim,nama"], "mahasiswa.csv", { type: "text/csv" });

    renderScreen(onImport);
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(errorMessage);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Periksa templat dan pastikan semua kolom wajib tersedia.",
    );
  });

  it("AC-MD-005.04 rejects an unsupported file before submitting it", async () => {
    const user = userEvent.setup({ applyAccept: false });

    const onImport = vi.fn<NonNullable<MasterDataImportScreenProps["onImport"]>>();

    const file = new File(["data"], "mahasiswa.pdf", { type: "application/pdf" });

    renderScreen(onImport);
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);

    expect(screen.getByRole("alert")).toHaveTextContent("Gunakan berkas CSV atau XLSX.");
    expect(onImport).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Impor data" })).toBeDisabled();
  });

  it("announces processing while a selected student file is being imported", async () => {
    const user = userEvent.setup();

    let completeImport: ((result: ReturnType<typeof success<ImportReport>>) => void) | undefined;

    const onImport = vi.fn<NonNullable<MasterDataImportScreenProps["onImport"]>>(
      () =>
        new Promise((resolve) => {
          completeImport = resolve;
        }),
    );

    const file = new File(["student rows"], "mahasiswa.xlsx");

    renderScreen(onImport);
    await user.upload(screen.getByLabelText("Berkas mahasiswa"), file);
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    expect(screen.getByRole("status")).toHaveTextContent("Memproses berkas mahasiswa...");
    expect(screen.getByRole("button", { name: "Memproses..." })).toBeDisabled();

    completeImport?.(success(mixedReport));
    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
  });
});
