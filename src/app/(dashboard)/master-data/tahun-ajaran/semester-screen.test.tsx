// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { SemesterDto } from "@/modules/master-data";
import { semesterFixtures } from "./semester-fixtures";
import { SemesterScreen } from "./semester-screen";

const timestamp = "2026-11-22T02:00:00Z";

function semester(
  index: number,
  values: Partial<Pick<SemesterDto, "startYear" | "term" | "active">> = {},
): SemesterDto {
  return {
    id: `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    startYear: values.startYear ?? 2025,
    endYear: (values.startYear ?? 2025) + 1,
    term: values.term ?? "Ganjil",
    active: values.active ?? false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function renderScreen(initialSemesters: SemesterDto[] = semesterFixtures) {
  return render(<SemesterScreen initialSemesters={initialSemesters} />);
}

describe("Semester screen", () => {
  afterEach(cleanup);

  it("AC-MD-002.01 creates a semester with its selected initial status", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah semester" }));
    await user.clear(screen.getByLabelText("Tahun mulai"));
    await user.type(screen.getByLabelText("Tahun mulai"), "2028");
    await user.selectOptions(screen.getByLabelText("Tipe semester"), "Genap");
    await user.selectOptions(screen.getByLabelText("Status awal"), "true");
    await user.click(screen.getByRole("button", { name: "Simpan semester" }));

    const row = await screen.findByRole("row", { name: /2028\/2029.*Genap/ });
    expect(row).toBeVisible();
    expect(within(row).getByText("Aktif", { exact: true })).toBeVisible();
  });

  it("AC-MD-002.02 activates an inactive semester", async () => {
    const user = userEvent.setup();
    renderScreen([semester(1, { startYear: 2024, term: "Genap" })]);

    await user.click(screen.getByRole("button", { name: "Aktifkan Semester Genap 2024/2025" }));

    const row = screen.getByRole("row", { name: /2024\/2025.*Genap/ });
    expect(row).toBeVisible();
    expect(within(row).getByText("Aktif", { exact: true })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Semester Genap 2024/2025 berhasil diaktifkan.",
    );
  });

  it("AC-MD-002.03 keeps the previous active semester when another is activated", async () => {
    const user = userEvent.setup();
    const active = semester(1, { startYear: 2024, term: "Ganjil", active: true });
    const inactive = semester(2, { startYear: 2025, term: "Genap" });
    renderScreen([active, inactive]);

    await user.click(screen.getByRole("button", { name: "Aktifkan Semester Genap 2025/2026" }));

    const activeRows = screen.getAllByRole("row").slice(1);
    expect(activeRows).toHaveLength(2);
    expect(activeRows.every((row) => within(row).getByText("Aktif", { exact: true }))).toBe(true);
    expect(screen.getByText("2 semester aktif")).toBeVisible();
  });

  it("AC-MD-002.04 keeps a semester and reports the class reference when deletion is refused", async () => {
    const user = userEvent.setup();
    renderScreen([semester(1, { startYear: 2024, term: "Ganjil", active: true })]);

    await user.click(screen.getByRole("button", { name: "Hapus Semester Ganjil 2024/2025" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(
      await screen.findByText("Semester masih memiliki kelas dan tidak dapat dihapus."),
    ).toBeVisible();
    const row = screen.getByRole("row", { name: /2024\/2025.*Ganjil/ });
    expect(row).toBeVisible();
    expect(within(row).getByText("Aktif", { exact: true })).toBeVisible();
  });

  it("shows both active semesters in the page fixture", () => {
    renderScreen();

    expect(screen.getByText("2 semester aktif")).toBeVisible();
    expect(screen.getAllByText("Aktif")).toHaveLength(2);
  });

  it("distinguishes loading, empty, and failed list states", () => {
    const { rerender } = render(<SemesterScreen initialSemesters={[]} isLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar semester");
    expect(screen.queryByText("Belum ada semester.")).not.toBeInTheDocument();

    rerender(<SemesterScreen initialSemesters={[]} />);
    expect(screen.getByText("Belum ada semester.")).toBeVisible();

    rerender(
      <SemesterScreen
        initialSemesters={[]}
        loadError="Daftar semester belum dapat dimuat. Coba lagi."
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Daftar semester belum dapat dimuat. Coba lagi.",
    );
    expect(screen.queryByText("Belum ada semester.")).not.toBeInTheDocument();
    expect(screen.queryByText("0 semester aktif")).not.toBeInTheDocument();
  });
});
