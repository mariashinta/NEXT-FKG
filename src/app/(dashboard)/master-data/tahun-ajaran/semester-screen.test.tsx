// @vitest-environment jsdom

import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderScreen, semester } from "./semester-screen.test-utils";
import { semesterFixtures } from "./semester-fixtures";
import { SemesterScreen } from "./semester-screen";

describe("Semester screen", () => {
  afterEach(cleanup);

  it("shows both active semesters in the page fixture", () => {
    renderScreen();

    expect(screen.getByText("2 semester aktif")).toBeVisible();
    expect(screen.getAllByText("Aktif")).toHaveLength(2);
  });

  it("shows an empty list when no semesters exist", () => {
    renderScreen([]);

    expect(screen.getByText("Belum ada semester.")).toBeVisible();
  });

  it("AC-MD-002.01 links through the server-reported semester pages", () => {
    const { actions, rerender } = renderScreen();

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 4, limit: 25, total: 101 }}
        initialSemesters={semesterFixtures}
      />,
    );

    const pagination = screen.getByRole("navigation", { name: "Paginasi semester" });

    expect(within(pagination).getByRole("link", { name: "Halaman sebelumnya" })).toHaveAttribute(
      "href",
      "?page=3",
    );
    expect(within(pagination).getByRole("link", { name: "Halaman berikutnya" })).toHaveAttribute(
      "href",
      "?page=5",
    );
    expect(pagination).toHaveTextContent("Halaman 4 dari 5");
  });

  it("renders fresh server rows after revalidation without a full reload", () => {
    const { actions, rerender } = renderScreen([]);
    const refreshedSemester = semester(6, { startYear: 2031, term: "Genap" });

    expect(screen.getByText("Belum ada semester.")).toBeVisible();

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 1 }}
        initialSemesters={[refreshedSemester]}
      />,
    );

    expect(screen.getByRole("row", { name: /2031\/2032.*Genap/ })).toBeVisible();
    expect(screen.queryByText("Belum ada semester.")).not.toBeInTheDocument();
  });

  it("shows the server read error instead of an empty-list message", () => {
    renderScreen([], "Daftar semester belum dapat dimuat.");

    expect(screen.getByRole("alert")).toHaveTextContent("Daftar semester belum dapat dimuat.");
    expect(screen.queryByText("Belum ada semester.")).not.toBeInTheDocument();
  });
});
