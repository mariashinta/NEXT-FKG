// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SemesterDto } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import { AdminSemesterIndicator, semesterIndicatorState } from "./admin-semester-indicator";

const semester: SemesterDto = {
  active: true,
  createdAt: "2026-12-11T00:00:00.000Z",
  endYear: 2027,
  id: "00000000-0000-4000-8000-000000000001",
  startYear: 2026,
  term: "Ganjil",
  updatedAt: "2026-12-11T00:00:00.000Z",
};

describe("Administrator active semester indicator", () => {
  afterEach(() => cleanup());

  it("FE-S6-01 shows a status message when the semester lookup fails", () => {
    const state = semesterIndicatorState(
      failure("DEPENDENCY_UNAVAILABLE", "Layanan tidak tersedia."),
    );

    render(<AdminSemesterIndicator state={state} />);

    expect(screen.getByTestId("semester-indicator-error")).toHaveTextContent(
      "Semester aktif belum dapat dimuat.",
    );
  });

  it("FE-S6-01 hides the indicator when no semester is active", () => {
    const state = semesterIndicatorState(success([]));

    render(<AdminSemesterIndicator state={state} />);

    expect(screen.queryByTestId("semester-indicator-error")).not.toBeInTheDocument();
    expect(screen.queryByTestId("active-semester-indicator")).not.toBeInTheDocument();
  });

  it("FE-S6-01 labels the active semester", () => {
    const state = semesterIndicatorState(success([semester]));

    render(<AdminSemesterIndicator state={state} />);

    expect(screen.getByTestId("active-semester-indicator")).toHaveTextContent("Ganjil 2026/2027");
  });
});
