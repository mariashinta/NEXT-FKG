// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { OperationalSummary } from "@/modules/dashboard";
import { DashboardScreen } from "./dashboard-screen";

const dashboardSummaryFixture: OperationalSummary = {
  programCount: 3,
  activeClassCount: 4,
  activeStudentCount: 14,
  archive: {
    classCount: 4,
    dhkUploaded: 3,
    dhunUploaded: 2,
    completeClassCount: 2,
  },
};

const sparseSummary: OperationalSummary = {
  programCount: 2,
  activeClassCount: 0,
  activeStudentCount: 0,
  archive: {
    classCount: 0,
    dhkUploaded: 0,
    dhunUploaded: 0,
    completeClassCount: 0,
  },
};

describe("Dashboard screen", () => {
  afterEach(() => cleanup());

  it("AC-DASH-001.01 shows program, active class, active student, and archive counts", () => {
    render(<DashboardScreen summary={dashboardSummaryFixture} />);

    expect(screen.getByRole("heading", { level: 1, name: "Dasbor" })).toBeVisible();
    expect(screen.getByTestId("dashboard-program-count")).toHaveTextContent("3");
    expect(screen.getByTestId("dashboard-class-count")).toHaveTextContent("4");
    expect(screen.getByTestId("dashboard-student-count")).toHaveTextContent("14");

    expect(screen.getByTestId("dashboard-archive-percentage")).toHaveTextContent("50%");
    expect(screen.getByRole("progressbar", { name: "Kelengkapan arsip" })).toHaveAttribute(
      "aria-valuenow",
      "50",
    );
    expect(screen.getByTestId("dashboard-archive-class-count")).toHaveTextContent("4");
    expect(screen.getByTestId("dashboard-archive-dhk-count")).toHaveTextContent("3");
    expect(screen.getByTestId("dashboard-archive-dhun-count")).toHaveTextContent("2");
    expect(screen.getByTestId("dashboard-archive-complete-count")).toHaveTextContent("2");
    expect(screen.getByTestId("dashboard-archive-pending-count")).toHaveTextContent("3");
  });

  it("AC-DASH-001.02 separates zero values from an empty scope and keeps the page usable", () => {
    render(<DashboardScreen summary={sparseSummary} />);

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByTestId("dashboard-program-count")).toHaveTextContent("2");
    expect(screen.getByTestId("dashboard-class-count")).toHaveTextContent("0");
    expect(screen.getByTestId("dashboard-student-count")).toHaveTextContent("0");

    expect(screen.getByText("Cakupan kosong: belum ada kelas pada semester aktif.")).toBeVisible();
    expect(screen.getByText("Belum ada mahasiswa berstatus aktif.")).toBeVisible();
    expect(screen.getByTestId("dashboard-archive-empty")).toHaveTextContent(
      "Cakupan kosong: belum ada kelas pada semester aktif",
    );
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});
