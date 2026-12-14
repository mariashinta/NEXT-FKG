// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeRow, GradeSheet } from "@/modules/grades";
import { success } from "@/modules/shared";
import { GradeSheetScreen } from "./grade-sheet-screen";
import type { GradeSheetScreenProps } from "./grade-sheet-types";

const firstStudent: GradeRow = {
  studentId: "11111111-1111-4111-8111-111111111111",
  nim: "042111001",
  name: "Sarah Amanda",
  grade: null,
  statusNilai: "belum_input",
};

const secondStudent: GradeRow = {
  studentId: "22222222-2222-4222-8222-222222222222",
  nim: "042111002",
  name: "Budi Santoso",
  grade: null,
  statusNilai: "belum_input",
};

function makeSheet(rows: GradeRow[], rosterVersion = 2): GradeSheet {
  return {
    classId: classContextMock.id,
    rosterVersion,
    rows,
  };
}

function renderGradeScreen(overrides: Partial<GradeSheetScreenProps> = {}) {
  return render(
    <GradeSheetScreen
      classItem={overrides.classItem ?? classContextMock}
      initialSheet={overrides.initialSheet ?? makeSheet([firstStudent, secondStudent])}
      onSave={overrides.onSave}
    />,
  );
}

afterEach(cleanup);

describe("GradeSheetScreen", () => {
  it("AC-OP-003.06 shows class context without filter controls and displays empty states clearly", () => {
    const { unmount } = renderGradeScreen({
      initialSheet: makeSheet([firstStudent, secondStudent]),
    });

    expect(screen.getByRole("link", { name: "Input Nilai" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const contextRegion = screen.getByRole("region", { name: "Identitas kelas" });

    expect(contextRegion).toHaveTextContent(classContextMock.name);
    expect(contextRegion).toHaveTextContent(classContextMock.course.name);
    expect(contextRegion).toHaveTextContent("Ganjil 2026/2027");

    expect(screen.queryByLabelText(/Filter Kelas/i)).toBeNull();
    expect(screen.queryByLabelText(/Filter Semester/i)).toBeNull();
    expect(screen.queryByLabelText(/Filter Mata Kuliah/i)).toBeNull();

    expect(screen.getByRole("row", { name: /042111001.*Sarah Amanda/ })).toBeVisible();
    expect(screen.getByRole("row", { name: /042111002.*Budi Santoso/ })).toBeVisible();
    const gradeTableSection = screen.getByRole("region", { name: "Daftar Nilai Mahasiswa" });
    expect(within(gradeTableSection).getByText(/Belum ada nilai tersimpan/i)).toBeVisible();

    unmount();

    renderGradeScreen({ initialSheet: makeSheet([]) });

    expect(screen.getByText("Daftar peserta untuk input nilai belum tersedia.")).toBeVisible();
  });

  it("AC-OP-003.01 switches between numeric and letter inputs with exact letter choices and one save button", async () => {
    const user = userEvent.setup();
    renderGradeScreen();

    const modeSelect = screen.getByLabelText("Jenis input nilai");

    expect(modeSelect).toHaveValue("angka");
    expect(screen.getByRole("columnheader", { name: "Konversi huruf" })).toBeVisible();
    expect(screen.getByLabelText("Nilai angka untuk Sarah Amanda")).toBeVisible();
    expect(screen.queryByLabelText("Nilai huruf untuk Sarah Amanda")).toBeNull();

    const saveButtons = screen.getAllByRole("button", { name: "Simpan nilai" });

    expect(saveButtons).toHaveLength(1);

    const footerSummary = screen.getByTestId("grade-sheet-footer");

    expect(footerSummary).toHaveTextContent("2 mahasiswa");
    expect(footerSummary).toHaveTextContent(/valid/i);
    expect(within(footerSummary).getByRole("button", { name: "Simpan nilai" })).toBeVisible();

    await user.selectOptions(modeSelect, "huruf");

    expect(screen.getByRole("columnheader", { name: "Nilai huruf" })).toBeVisible();
    expect(screen.queryByLabelText("Nilai angka untuk Sarah Amanda")).toBeNull();

    const letterSelect = screen.getByLabelText("Nilai huruf untuk Sarah Amanda");

    expect(letterSelect).toBeVisible();

    const optionLabels = within(letterSelect)
      .getAllByRole("option")
      .map((option) => option.textContent);

    expect(optionLabels).toEqual(["Pilih nilai", "A", "B+", "B", "C+", "C", "D", "E"]);
  });

  it.each([
    ["85", "A"],
    ["75", "B+"],
    ["65", "B"],
    ["55", "C+"],
    ["45", "C"],
    ["35", "D"],
    ["100", "A"],
    ["0", "E"],
  ] as const)(
    "AC-OP-003.02 AC-OP-003.03 live-converts %s to %s",
    async (numericText, expectedLetter) => {
      const user = userEvent.setup();
      renderGradeScreen();

      const input = screen.getByLabelText("Nilai angka untuk Sarah Amanda");

      await user.clear(input);
      await user.type(input, numericText);

      expect(input).toHaveValue(numericText);
      expect(screen.getByLabelText("Huruf untuk Sarah Amanda")).toHaveTextContent(expectedLetter);
    },
  );

  it.each([
    ["-1", /minimal 0/i],
    ["101", /maksimal 100/i],
    ["abc", /berupa angka/i],
    ["85.123", /dua angka desimal/i],
  ] as const)(
    "AC-OP-003.04 refuses invalid numeric input %s and marks only the offending row",
    async (invalidInput, expectedMessage) => {
      const user = userEvent.setup();

      const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () =>
        success({ savedCount: 1 }),
      );

      renderGradeScreen({ onSave });

      const sarahInput = screen.getByLabelText("Nilai angka untuk Sarah Amanda");
      const budiInput = screen.getByLabelText("Nilai angka untuk Budi Santoso");

      await user.type(sarahInput, invalidInput);
      await user.type(budiInput, "80");
      await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

      expect(onSave).not.toHaveBeenCalled();

      const sarahRow = screen.getByRole("row", { name: /042111001.*Sarah Amanda/ });
      const budiRow = screen.getByRole("row", { name: /042111002.*Budi Santoso/ });

      expect(sarahRow).toHaveAttribute("data-invalid", "true");
      expect(sarahInput).toHaveAttribute("aria-invalid", "true");
      expect(within(sarahRow).getByRole("alert")).toHaveTextContent(expectedMessage);
      expect(sarahInput).toHaveValue(invalidInput);

      expect(budiRow).not.toHaveAttribute("data-invalid");
      expect(budiInput).toHaveAttribute("aria-invalid", "false");
      expect(budiInput).toHaveValue("80");
    },
  );

  it("AC-OP-003.04 rejects clearing a saved letter grade and marks server-rejected rows while keeping drafts", async () => {
    const user = userEvent.setup();

    const savedLetterStudent: GradeRow = {
      ...firstStudent,
      grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 1 },
      statusNilai: "belum_input",
    };

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () => ({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali nilai yang diisi.",
        issues: [{ field: "edits.0.letterGrade", message: "Pilihan nilai huruf tidak sah." }],
      },
    }));

    renderGradeScreen({
      initialSheet: makeSheet([savedLetterStudent, secondStudent]),
      onSave,
    });

    await user.selectOptions(screen.getByLabelText("Jenis input nilai"), "huruf");
    await user.selectOptions(screen.getByLabelText("Nilai huruf untuk Sarah Amanda"), "");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    expect(onSave).not.toHaveBeenCalled();

    const sarahRow = screen.getByRole("row", { name: /042111001.*Sarah Amanda/ });

    expect(sarahRow).toHaveAttribute("data-invalid", "true");

    await user.selectOptions(screen.getByLabelText("Nilai huruf untuk Sarah Amanda"), "A");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByRole("row", { name: /042111001.*Sarah Amanda/ })).toHaveAttribute(
        "data-invalid",
        "true",
      );
    });
    expect(screen.getByLabelText("Nilai huruf untuk Sarah Amanda")).toHaveValue("A");
  });
});
