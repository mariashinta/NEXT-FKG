// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ArchiveSummaryScreen } from "./archive-summary-screen";
import {
  completeClassId,
  partialClassId,
  pendingClassId,
  summaryCompletenessFixture,
  summaryProgramsFixture,
  summaryRowsFixture,
  summarySemestersFixture,
} from "./archive-summary-test-fixtures";

describe("Archive summary screen", () => {
  afterEach(() => cleanup());

  it("AC-AR-001.04 AC-AR-003.03 AC-AR-004.01 renders a read-only archive summary table with required columns and history links", () => {
    render(
      <ArchiveSummaryScreen
        completeness={summaryCompletenessFixture}
        filters={{}}
        programs={summaryProgramsFixture}
        rows={summaryRowsFixture}
        semesters={summarySemestersFixture}
      />,
    );

    expect(screen.getByRole("heading", { name: "Verifikasi Arsip" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Unggah|Hapus|Edit|Simpan/i })).toBeNull();
    expect(screen.queryByLabelText("Berkas dokumen arsip")).toBeNull();

    const table = screen.getByRole("table", { name: "Rekap kelengkapan arsip" });
    const headers = within(table).getAllByRole("columnheader");

    expect(headers.map((header) => header.textContent?.trim())).toEqual([
      "Semester",
      "Kelas",
      "Mata Kuliah",
      "Program Studi",
      "DHK",
      "DHUN",
      "Kelengkapan",
      "Pembaruan Terakhir",
      "Riwayat",
    ]);

    const completeRow = within(table).getByRole("row", { name: /S2 - MIKG - 2026/ });

    expect(within(completeRow).getByRole("link", { name: "Lihat riwayat" })).toHaveAttribute(
      "href",
      `/kelas/${completeClassId}/arsip`,
    );

    const partialRow = within(table).getByRole("row", { name: /S2 - MIKG - 2025/ });

    expect(within(partialRow).getByRole("link", { name: "Lihat riwayat" })).toHaveAttribute(
      "href",
      `/kelas/${partialClassId}/arsip`,
    );

    const pendingRow = within(table).getByRole("row", { name: /S3 - DIKG - 2026/ });

    expect(within(pendingRow).getByRole("link", { name: "Lihat riwayat" })).toHaveAttribute(
      "href",
      `/kelas/${pendingClassId}/arsip`,
    );
  });

  it("AC-AR-003.01 AC-AR-003.02 AC-AR-003.04 AC-AR-005.02 AC-AR-005.03 displays statuses, completeness scale, timestamps, and empty timestamp dash marker", () => {
    render(
      <ArchiveSummaryScreen
        completeness={summaryCompletenessFixture}
        filters={{}}
        programs={summaryProgramsFixture}
        rows={summaryRowsFixture}
        semesters={summarySemestersFixture}
      />,
    );

    const stats = screen.getByRole("region", { name: "Ringkasan kelengkapan arsip" });

    expect(within(stats).getByTestId("archive-summary-total")).toHaveTextContent("3");
    expect(within(stats).getByTestId("archive-summary-complete")).toHaveTextContent("1");
    expect(within(stats).getByTestId("archive-summary-dhk")).toHaveTextContent("2");
    expect(within(stats).getByTestId("archive-summary-dhun")).toHaveTextContent("1");

    const table = screen.getByRole("table", { name: "Rekap kelengkapan arsip" });
    const completeRow = within(table).getByRole("row", { name: /S2 - MIKG - 2026/ });

    expect(completeRow).toHaveTextContent("Ganjil 2026/2027");
    expect(completeRow).toHaveTextContent("MIKG601 — Metodologi Penelitian");
    expect(completeRow).toHaveTextContent("S2-MIKG — Magister Ilmu Kedokteran Gigi");
    expect(within(completeRow).getAllByText("Sudah Unggah")).toHaveLength(2);
    expect(completeRow).toHaveTextContent("2/2");
    expect(completeRow).toHaveTextContent("2 dari 2 dokumen");
    expect(completeRow).toHaveTextContent("09 Des 2026, 11.30");

    const partialRow = within(table).getByRole("row", { name: /S2 - MIKG - 2025/ });

    expect(partialRow).toHaveTextContent("Genap 2025/2026");
    expect(within(partialRow).getByTestId("archive-row-dhk")).toHaveTextContent("Sudah Unggah");
    expect(within(partialRow).getByTestId("archive-row-dhun")).toHaveTextContent("Menunggu");
    expect(partialRow).toHaveTextContent("1/2");
    expect(partialRow).toHaveTextContent("1 dari 2 dokumen");
    expect(partialRow).toHaveTextContent("08 Des 2026, 17.15");

    const pendingRow = within(table).getByRole("row", { name: /S3 - DIKG - 2026/ });

    expect(within(pendingRow).getAllByText("Menunggu")).toHaveLength(2);
    expect(pendingRow).toHaveTextContent("0/2");
    expect(pendingRow).toHaveTextContent("0 dari 2 dokumen");
    expect(within(pendingRow).getByTestId("archive-row-last-changed")).toHaveTextContent("—");
  });
});
