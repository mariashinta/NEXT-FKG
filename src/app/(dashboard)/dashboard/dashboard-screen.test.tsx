// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { OperationalSummary } from "@/modules/dashboard";
import type { DashboardClassShortcutProps } from "./dashboard-class-shortcut-card";
import { DashboardScreen } from "./dashboard-screen";

const classShortcutFixture: DashboardClassShortcutProps = {
  semesters: [],
  defaultSemesterId: "",
  semestersError: null,
  async load() {
    return {
      ok: true,
      data: { classes: { items: [], total: 0 }, programs: [], courses: [] },
    };
  },
};

const classRows = [
  {
    id: "40000000-0000-4000-8000-000000000001",
    name: "S2 - MIKG - 2026",
    cohortYear: 2026,
    courseName: "Metodologi Penelitian",
    programName: "Magister Ilmu Kedokteran Gigi",
    pjmkName: "drg. R. Aditya",
    activeStudentCount: 24,
    dhk: "sudah_unggah" as const,
    dhun: "sudah_unggah" as const,
  },
  {
    id: "40000000-0000-4000-8000-000000000002",
    name: "PPDGS - KONS - 2026",
    cohortYear: 2026,
    courseName: "Konservasi Gigi Lanjut",
    programName: "Konservasi Gigi",
    pjmkName: null,
    activeStudentCount: 16,
    dhk: "sudah_unggah" as const,
    dhun: "menunggu" as const,
  },
  {
    id: "40000000-0000-4000-8000-000000000003",
    name: "S3 - DIKG - 2025",
    cohortYear: 2025,
    courseName: "Filsafat Ilmu",
    programName: "Doktor Ilmu Kedokteran Gigi",
    pjmkName: null,
    activeStudentCount: 0,
    dhk: "menunggu" as const,
    dhun: "menunggu" as const,
  },
];

const dashboardSummaryFixture: OperationalSummary = {
  programCount: 3,
  activeClassCount: 4,
  activeStudentCount: 14,
  updatedAt: "2026-12-11T08:42:00.000Z",
  classes: { ok: true, data: classRows },
  archive: {
    ok: true,
    data: { classCount: 4, dhkUploaded: 3, dhunUploaded: 2, completeClassCount: 2 },
  },
};

const emptySummary: OperationalSummary = {
  programCount: 2,
  activeClassCount: 0,
  activeStudentCount: 0,
  updatedAt: "2026-12-11T08:42:00.000Z",
  classes: { ok: true, data: [] },
  archive: {
    ok: true,
    data: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
  },
};

const classesErrorMessage = "Daftar kelas semester aktif belum dapat dimuat. Silakan coba lagi.";
const archiveErrorMessage = "Status arsip semester aktif belum dapat dimuat. Silakan coba lagi.";

function summaryWithSections(
  classes: OperationalSummary["classes"],
  archive: OperationalSummary["archive"],
): OperationalSummary {
  return { ...dashboardSummaryFixture, classes, archive };
}

describe("Dashboard screen", () => {
  afterEach(() => cleanup());

  it("AC-DASH-001.01 shows four metrics, the update time, active classes, and archive completeness", () => {
    render(
      <DashboardScreen classShortcut={classShortcutFixture} summary={dashboardSummaryFixture} />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Dasbor" })).toBeVisible();
    expect(screen.getByTestId("dashboard-program-count")).toHaveTextContent("3");
    expect(screen.getByTestId("dashboard-class-count")).toHaveTextContent("4");
    expect(screen.getByTestId("dashboard-student-count")).toHaveTextContent("14");
    expect(screen.getByTestId("dashboard-archive-percentage")).toHaveTextContent("50%");
    expect(screen.getByTestId("dashboard-updated-at")).toHaveTextContent("Data diperbarui");

    const rows = screen.getAllByTestId("dashboard-class-row");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("S2 - MIKG - 2026");
    expect(rows[0]).toHaveTextContent("Metodologi Penelitian");
    expect(rows[0]).toHaveTextContent("drg. R. Aditya");
    expect(rows[0]).toHaveTextContent("24");
    expect(rows[0]).toHaveTextContent("Lengkap");

    const secondRow = rows[1];
    const thirdRow = rows[2];

    if (!secondRow || !thirdRow) {
      throw new Error("Expected three dashboard class rows.");
    }

    expect(within(secondRow).getByText("Sebagian")).toBeVisible();
    expect(within(thirdRow).getByText("Menunggu")).toBeVisible();
    expect(within(secondRow).getByText("Belum ditetapkan")).toBeVisible();

    expect(screen.getByRole("link", { name: "S2 - MIKG - 2026" })).toHaveAttribute(
      "href",
      "/kelas/40000000-0000-4000-8000-000000000001",
    );
    expect(screen.getByRole("link", { name: /Lihat semua/ })).toHaveAttribute("href", "/kelas");
    expect(screen.getByRole("link", { name: "Buka rekap" })).toHaveAttribute(
      "href",
      "/arsip/verifikasi",
    );

    expect(screen.getByTestId("dashboard-archive-class-count")).toHaveTextContent("4");
    expect(screen.getByTestId("dashboard-archive-dhk-count")).toHaveTextContent("3");
    expect(screen.getByTestId("dashboard-archive-dhun-count")).toHaveTextContent("2");
    expect(screen.getByTestId("dashboard-archive-complete-count")).toHaveTextContent("2");
    expect(screen.getByTestId("dashboard-archive-pending-count")).toHaveTextContent("2");
    expect(screen.getByRole("progressbar", { name: "Kelengkapan arsip" })).toHaveAttribute(
      "aria-valuenow",
      "50",
    );
  });

  it("AC-DASH-001.02 separates zero values from an empty scope and keeps the page usable", () => {
    render(<DashboardScreen classShortcut={classShortcutFixture} summary={emptySummary} />);

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByTestId("dashboard-program-count")).toHaveTextContent("2");
    expect(screen.getByTestId("dashboard-class-count")).toHaveTextContent("0");
    expect(screen.getByTestId("dashboard-student-count")).toHaveTextContent("0");
    expect(screen.getByTestId("dashboard-archive-percentage")).toHaveTextContent("0%");
    expect(screen.getByTestId("dashboard-classes-empty")).toBeVisible();
    expect(screen.getByTestId("dashboard-archive-empty")).toBeVisible();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("AC-DASH-001.03 shows a load failure with a retry action", () => {
    render(
      <DashboardScreen
        classShortcut={classShortcutFixture}
        loadError="Ringkasan dasbor belum dapat dimuat."
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Ringkasan dasbor belum dapat dimuat.");
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeEnabled();
    expect(screen.queryByTestId("dashboard-program-count")).toBeNull();
  });

  it("AC-UI-001.03 keeps metrics and archive visible when only the class table fails", () => {
    render(
      <DashboardScreen
        classShortcut={classShortcutFixture}
        summary={summaryWithSections(
          { ok: false, error: { code: "CLASSES_UNAVAILABLE", message: classesErrorMessage } },
          dashboardSummaryFixture.archive,
        )}
      />,
    );

    expect(screen.getByTestId("dashboard-classes-error")).toHaveTextContent(classesErrorMessage);
    expect(screen.getByTestId("dashboard-program-count")).toHaveTextContent("3");
    expect(screen.getByTestId("dashboard-archive-class-count")).toHaveTextContent("4");
    expect(screen.queryAllByTestId("dashboard-class-row")).toHaveLength(0);
  });

  it("AC-UI-001.03 keeps the class table visible and marks archive status unavailable when archive reads fail", () => {
    render(
      <DashboardScreen
        classShortcut={classShortcutFixture}
        summary={summaryWithSections(
          {
            ok: true,
            data: classRows.map((row) => ({ ...row, dhk: null, dhun: null })),
          },
          { ok: false, error: { code: "ARCHIVE_UNAVAILABLE", message: archiveErrorMessage } },
        )}
      />,
    );

    expect(screen.getByTestId("dashboard-archive-error")).toHaveTextContent(archiveErrorMessage);
    expect(screen.getAllByTestId("dashboard-class-row")).toHaveLength(3);
    expect(screen.getAllByText("Belum tersedia")).toHaveLength(3);
    expect(screen.queryByText("Menunggu")).toBeNull();
    expect(screen.getByTestId("dashboard-archive-percentage")).toHaveTextContent("—");
    expect(screen.getByTestId("dashboard-program-count")).toHaveTextContent("3");
  });

  it("AC-UI-001.03 shows recovery instructions when only the row archive status is unavailable", () => {
    render(
      <DashboardScreen
        classShortcut={classShortcutFixture}
        summary={summaryWithSections(
          {
            ok: true,
            data: classRows.map((row) => ({ ...row, dhk: null, dhun: null })),
          },
          dashboardSummaryFixture.archive,
        )}
      />,
    );

    expect(screen.getByTestId("dashboard-class-archive-error")).toHaveTextContent(
      "Status arsip per kelas belum dapat dimuat. Muat ulang ringkasan untuk mencoba lagi.",
    );
    expect(screen.getAllByTestId("dashboard-class-row")).toHaveLength(3);
    expect(screen.getByTestId("dashboard-archive-class-count")).toHaveTextContent("4");
    expect(screen.queryByTestId("dashboard-archive-error")).toBeNull();
  });
});
