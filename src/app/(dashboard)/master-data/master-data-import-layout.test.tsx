// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportKind } from "@/modules/master-data";
import { MasterDataImportScreen } from "./master-data-import-screen";
import {
  stubImportEndpoints,
  validLecturerPreview,
  validPreview,
  type ImportErrorBody,
} from "./master-data-import-test-fixtures";

type ScreenExpectation = {
  dropzonePrompt: string;
  fileLabel: string;
  formatTitle: string;
  heading: string;
  kind: ImportKind;
  reportTitle: string;
};

const screens: ScreenExpectation[] = [
  {
    dropzonePrompt: "Seret berkas ke sini atau pilih berkas",
    fileLabel: "Berkas mahasiswa",
    formatTitle: "Format berkas",
    heading: "Impor Mahasiswa",
    kind: "student",
    reportTitle: "Hasil pemeriksaan baris",
  },
  {
    dropzonePrompt: "Seret berkas atau pilih berkas",
    fileLabel: "Berkas dosen",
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
    ({ dropzonePrompt, fileLabel, formatTitle, heading, kind }) => {
      render(<MasterDataImportScreen kind={kind} />);

      expect(screen.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      expect(screen.getByRole("region", { name: formatTitle })).toBeVisible();
      expect(screen.getByRole("region", { name: "Unggah berkas" })).toBeVisible();
      expect(screen.getByText(dropzonePrompt)).toBeVisible();
      expect(screen.getByRole("button", { name: "Pilih berkas" })).toBeVisible();
      expect(screen.getByLabelText(fileLabel)).toBeEnabled();
      expect(screen.queryByRole("button", { name: "Impor baris valid" })).not.toBeInTheDocument();
    },
  );

  it.each(screens)(
    "AC-UI-001.07 previews $kind rows before confirming the import",
    async ({ fileLabel, kind, reportTitle }) => {
      const user = userEvent.setup();
      const request = stubImportEndpoints({ preview: validPreview });

      render(<MasterDataImportScreen kind={kind} />);
      await user.upload(
        screen.getByLabelText(fileLabel),
        new File(["rows"], "berkas.csv", { type: "text/csv" }),
      );

      const previewCard = await screen.findByRole("region", { name: reportTitle });
      const confirm = within(previewCard).getByRole("button", { name: "Impor baris valid" });

      expect(within(previewCard).getByText("Siap diimpor")).toBeVisible();
      expect(confirm).toBeEnabled();
      expect(request).toHaveBeenCalledOnce();
      expect(String(request.mock.calls[0]?.[0])).toMatch(/\/preview$/);

      await user.click(confirm);

      expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
      expect(request).toHaveBeenCalledTimes(2);
      expect(String(request.mock.calls[1]?.[0])).not.toMatch(/\/preview$/);
    },
  );

  it("AC-UI-001.07 shows each lecturer department in the preview", async () => {
    const user = userEvent.setup();
    const request = stubImportEndpoints({ preview: validLecturerPreview });

    render(<MasterDataImportScreen kind="lecturer" />);
    await user.upload(
      screen.getByLabelText("Berkas dosen"),
      new File(["rows"], "dosen.csv", { type: "text/csv" }),
    );

    const previewCard = await screen.findByRole("region", { name: "Hasil validasi impor" });

    expect(within(previewCard).getByRole("columnheader", { name: "Departemen" })).toBeVisible();
    expect(
      within(previewCard).getByRole("row", { name: /197805122003121002 .*Konservasi Gigi/ }),
    ).toBeVisible();
    expect(request).toHaveBeenCalledOnce();
    expect(String(request.mock.calls[0]?.[0])).toMatch(/\/preview$/);
  });

  it("AC-UI-001.07 reports checked rows with a status summary and row reasons", async () => {
    const user = userEvent.setup();
    stubImportEndpoints();

    render(<MasterDataImportScreen />);
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["student rows"], "mahasiswa.csv", { type: "text/csv" }),
    );
    await user.click(await screen.findByRole("button", { name: "Impor baris valid" }));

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
    stubImportEndpoints({
      preview: validPreview,
      report: { inserted: 0, failed: 0, issues: [] },
    });

    render(<MasterDataImportScreen />);
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["nim,nama\n"], "mahasiswa-kosong.csv", { type: "text/csv" }),
    );
    await user.click(await screen.findByRole("button", { name: "Impor baris valid" }));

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
    expect(screen.queryByRole("button", { name: "Impor baris valid" })).not.toBeInTheDocument();
  });

  it("AC-UI-001.07 explains a preview failure without enabling the confirmation", async () => {
    const user = userEvent.setup();

    const previewError: ImportErrorBody = {
      error: { code: "VALIDATION_ERROR", message: "Kolom wajib tidak lengkap atau berulang." },
    };

    stubImportEndpoints({ previewError });

    render(<MasterDataImportScreen />);
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["nim,nama\n"], "mahasiswa.csv", { type: "text/csv" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kolom wajib tidak lengkap atau berulang.",
    );
    expect(screen.queryByRole("button", { name: "Impor baris valid" })).not.toBeInTheDocument();
  });
});
