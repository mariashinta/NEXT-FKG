// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterDataImportScreen } from "./master-data-import-screen";
import {
  stubImportEndpoints,
  stubPendingFetch,
  validLecturerPreview,
} from "./master-data-import-test-fixtures";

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
    const formatCard = screen.getByRole("region", { name: "Templat data" });

    expect(
      within(formatCard).getByText(/Kolom wajib dosen: NIP, nama, dan departemen/),
    ).toBeVisible();
    expect(within(formatCard).getByRole("link", { name: "Unduh templat Excel" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/lecturer/template?format=xlsx",
    );
    expect(within(formatCard).getByRole("link", { name: "Unduh templat CSV" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/lecturer/template?format=csv",
    );
  });

  it("AC-MD-007.02 uploads a lecturer file and shows the successful row count", async () => {
    const user = userEvent.setup();
    stubImportEndpoints({
      preview: validLecturerPreview,
      report: { inserted: 1, failed: 0, issues: [] },
    });

    renderLecturerImportScreen();
    await user.upload(
      screen.getByLabelText("Berkas dosen"),
      new File(["lecturer rows"], "dosen.csv", { type: "text/csv" }),
    );

    const previewCard = await screen.findByRole("region", { name: "Hasil validasi impor" });

    expect(within(previewCard).getByText("Siap diimpor")).toBeVisible();
    await user.click(within(previewCard).getByRole("button", { name: "Impor baris valid" }));

    expect(await screen.findByText("1 baris berhasil diimpor")).toBeVisible();
    expect(screen.getByText("Semua baris berhasil diimpor.")).toBeVisible();
  });

  it("AC-MD-007.02 announces processing while a lecturer file is being checked", async () => {
    const user = userEvent.setup();
    const pending = stubPendingFetch();

    renderLecturerImportScreen();
    await user.upload(
      screen.getByLabelText("Berkas dosen"),
      new File(["lecturer rows"], "dosen.csv", { type: "text/csv" }),
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memeriksa berkas dosen...");
    pending.complete("/preview", { data: validLecturerPreview });
    expect(await screen.findByRole("button", { name: "Impor baris valid" })).toBeEnabled();
  });

  it("AC-MD-007.03 shows duplicate NIP failures with the source row and reason", async () => {
    const user = userEvent.setup();
    stubImportEndpoints({
      preview: validLecturerPreview,
      report: {
        inserted: 1,
        failed: 1,
        issues: [{ row: 3, field: "nip", message: "NIP sudah terdaftar." }],
      },
    });

    renderLecturerImportScreen();
    await user.upload(
      screen.getByLabelText("Berkas dosen"),
      new File(["lecturer rows"], "dosen.csv", { type: "text/csv" }),
    );
    await user.click(await screen.findByRole("button", { name: "Impor baris valid" }));

    expect(await screen.findByText("1 baris gagal")).toBeVisible();
    expect(screen.getByRole("row", { name: /3 NIP NIP sudah terdaftar/ })).toBeVisible();
  });
});
