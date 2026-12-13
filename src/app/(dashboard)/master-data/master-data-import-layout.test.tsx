// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportKind, ImportReport } from "@/modules/master-data";
import { MasterDataImportScreen } from "./master-data-import-screen";

const mixedReport: ImportReport = {
  inserted: 2,
  failed: 2,
  issues: [
    { row: 3, field: "nim", message: "NIM sudah terdaftar." },
    { row: 4, field: "nim", message: "NIM wajib diisi." },
  ],
};

function importResponse(body: { data: ImportReport }): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status: 200,
  });
}

function stubStudentImport(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => importResponse({ data: mixedReport })),
  );
}

type ScreenExpectation = {
  dropzonePrompt: string;
  formatTitle: string;
  heading: string;
  kind: ImportKind;
  reportTitle: string;
};

const screens: ScreenExpectation[] = [
  {
    dropzonePrompt: "Seret berkas ke sini atau pilih berkas",
    formatTitle: "Format berkas",
    heading: "Impor Mahasiswa",
    kind: "student",
    reportTitle: "Hasil pemeriksaan baris",
  },
  {
    dropzonePrompt: "Seret berkas atau pilih berkas",
    formatTitle: "Templat data",
    heading: "Impor Dosen",
    kind: "lecturer",
    reportTitle: "Hasil validasi impor",
  },
];

describe("Master data import layout", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
  });

  it.each(screens)(
    "AC-UI-001.07 renders the $kind format and upload cards from the mockup",
    ({ dropzonePrompt, formatTitle, heading, kind }) => {
      render(<MasterDataImportScreen kind={kind} />);

      expect(screen.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      expect(screen.getByRole("region", { name: formatTitle })).toBeVisible();
      expect(screen.getByRole("region", { name: "Unggah berkas" })).toBeVisible();
      expect(screen.getByText(dropzonePrompt)).toBeVisible();
      expect(screen.getByRole("button", { name: "Pilih berkas" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Impor data" })).toBeDisabled();
    },
  );

  it("AC-UI-001.07 offers both template downloads from the format card", () => {
    render(<MasterDataImportScreen />);
    const formatCard = screen.getByRole("region", { name: "Format berkas" });

    expect(within(formatCard).getByRole("link", { name: "Unduh templat Excel" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/student/template?format=xlsx",
    );
    expect(within(formatCard).getByRole("link", { name: "Unduh templat CSV" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/student/template?format=csv",
    );
  });

  it("AC-UI-001.07 reports checked rows with a status summary and row reasons", async () => {
    const user = userEvent.setup();
    stubStudentImport();

    render(<MasterDataImportScreen />);
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["student rows"], "mahasiswa.csv", { type: "text/csv" }),
    );
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    const reportCard = await screen.findByRole("region", { name: "Hasil pemeriksaan baris" });

    expect(within(reportCard).getByText("2 berhasil · 2 gagal")).toBeVisible();
    expect(within(reportCard).getByRole("columnheader", { name: "Baris" })).toBeVisible();
    expect(within(reportCard).getByRole("columnheader", { name: "Kolom" })).toBeVisible();
    expect(within(reportCard).getByRole("columnheader", { name: "Alasan" })).toBeVisible();
    expect(
      within(reportCard).getByRole("row", { name: /3 NIM NIM sudah terdaftar/ }),
    ).toBeVisible();
    expect(within(reportCard).getByRole("row", { name: /4 NIM NIM wajib diisi/ })).toBeVisible();
  });

  it("AC-UI-001.07 explains a report with no rows to import", async () => {
    const user = userEvent.setup();

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () =>
        importResponse({ data: { inserted: 0, failed: 0, issues: [] } }),
      ),
    );

    render(<MasterDataImportScreen />);
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["nim,nama\n"], "mahasiswa-kosong.csv", { type: "text/csv" }),
    );
    await user.click(screen.getByRole("button", { name: "Impor data" }));

    const reportCard = await screen.findByRole("region", { name: "Hasil pemeriksaan baris" });

    expect(
      within(reportCard).getByText(
        "Tidak ada baris yang dapat diimpor. Periksa isi berkas lalu coba lagi.",
      ),
    ).toBeVisible();
    expect(within(reportCard).queryByText("0 baris gagal")).not.toBeInTheDocument();
    expect(within(reportCard).queryByText("0 baris berhasil diimpor")).not.toBeInTheDocument();
  });

  it("AC-UI-001.07 keeps the file rejection message beside the dropzone", async () => {
    const user = userEvent.setup({ applyAccept: false });

    render(<MasterDataImportScreen />);
    const uploadCard = screen.getByRole("region", { name: "Unggah berkas" });
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["data"], "mahasiswa.pdf", { type: "application/pdf" }),
    );

    expect(within(uploadCard).getByRole("alert")).toHaveTextContent(
      "Gunakan berkas CSV atau XLSX.",
    );
    expect(within(uploadCard).getByRole("button", { name: "Impor data" })).toBeDisabled();
  });
});
