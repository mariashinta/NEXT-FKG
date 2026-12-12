// @vitest-environment jsdom

import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { renderScreen, semester } from "./semester-screen.test-utils";
import { semesterFixtures } from "./semester-fixtures";
import { SemesterScreen } from "./semester-screen";

describe("Semester screen", () => {
  afterEach(cleanup);

  it("AC-UI-001.05 aligns the catalog header, table status, and dialog pattern", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByText("Data master")).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 1, name: "Tahun Ajaran & Semester" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Kelola periode akademik. Lebih dari satu semester dapat berstatus aktif secara bersamaan.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Sistem mendukung beberapa semester aktif beriringan untuk memfasilitasi semester reguler dan transisi.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("table", { name: "Daftar semester" })).toBeVisible();
    expect(screen.getByText("Nonaktif")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Simpan semester" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tambah semester" }));

    expect(screen.getByRole("dialog", { name: "Tambah semester" })).toBeVisible();
    expect(screen.getByLabelText("Tahun mulai")).toBeVisible();
    expect(screen.getByRole("button", { name: "Simpan semester" })).toBeVisible();
  });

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

  it("AC-UI-001.05 shows the server read error without empty or zero summaries", () => {
    renderScreen([], "Daftar semester belum dapat dimuat.");

    expect(screen.getByRole("alert")).toHaveTextContent("Daftar semester belum dapat dimuat.");
    expect(screen.queryByText("Belum ada semester.")).not.toBeInTheDocument();
    expect(screen.queryByText("0 periode akademik")).not.toBeInTheDocument();
    expect(screen.queryByText("0 semester aktif")).not.toBeInTheDocument();
  });
});
