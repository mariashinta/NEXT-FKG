// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeRow, GradeSheet } from "@/modules/grades";
import { failure, success } from "@/modules/shared";
import ClassGradesLoading from "./loading";
import { GradeSheetScreen } from "./grade-sheet-screen";
import type { GradeSheetScreenProps } from "./grade-sheet-types";

const firstStudentId = "11111111-1111-4111-8111-111111111111";
const secondStudentId = "22222222-2222-4222-8222-222222222222";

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
      initialSheet={overrides.initialSheet ?? makeSheet([])}
      onSave={overrides.onSave}
    />,
  );
}

afterEach(cleanup);

describe("GradeSheetScreen saved grades and batch edits", () => {
  it("AC-OP-003.05 shows saved numeric and letter grades with their stored methods and preserves untouched rows when switching modes", async () => {
    const user = userEvent.setup();

    renderGradeScreen({
      initialSheet: makeSheet([
        {
          studentId: firstStudentId,
          nim: "042111001",
          name: "Sarah Amanda",
          grade: { method: "angka", numericGrade: 88, letterGrade: "A", revision: 2 },
          statusNilai: "belum_input",
        },
        {
          studentId: secondStudentId,
          nim: "042111002",
          name: "Budi Santoso",
          grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 4 },
          statusNilai: "belum_input",
        },
      ]),
    });

    const sarahRow = screen.getByRole("row", { name: /042111001.*Sarah Amanda/ });
    const budiRow = screen.getByRole("row", { name: /042111002.*Budi Santoso/ });

    expect(screen.getByLabelText("Nilai angka untuk Sarah Amanda")).toHaveValue("88");
    expect(within(sarahRow).getByText("A")).toBeVisible();
    expect(within(sarahRow).getByText("Nilai angka")).toBeVisible();
    expect(within(sarahRow).getByText("Tersimpan")).toBeVisible();

    expect(
      within(budiRow).getByLabelText("Nilai angka kosong untuk Budi Santoso"),
    ).toHaveTextContent("—");
    expect(within(budiRow).getByText("B+")).toBeVisible();
    expect(within(budiRow).getByText("Nilai huruf")).toBeVisible();
    expect(within(budiRow).getByText("Tersimpan")).toBeVisible();

    await user.selectOptions(screen.getByLabelText("Jenis input nilai"), "huruf");

    expect(within(sarahRow).getByText("88")).toBeVisible();
    expect(screen.getByLabelText("Nilai huruf untuk Budi Santoso")).toHaveValue("B+");
    expect(
      within(budiRow).getByLabelText("Nilai angka kosong untuk Budi Santoso"),
    ).toHaveTextContent("—");
  });

  it("AC-OP-003.07 submits only edited letter rows without numericGrade and keeps untouched rows unchanged", async () => {
    const user = userEvent.setup();

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () =>
      success({ savedCount: 1 }),
    );

    renderGradeScreen({
      initialSheet: makeSheet([
        {
          studentId: firstStudentId,
          nim: "042111001",
          name: "Sarah Amanda",
          grade: { method: "angka", numericGrade: 88, letterGrade: "A", revision: 2 },
          statusNilai: "belum_input",
        },
        {
          studentId: secondStudentId,
          nim: "042111002",
          name: "Budi Santoso",
          grade: null,
          statusNilai: "belum_input",
        },
      ]),
      onSave,
    });

    await user.selectOptions(screen.getByLabelText("Jenis input nilai"), "huruf");
    await user.selectOptions(screen.getByLabelText("Nilai huruf untuk Budi Santoso"), "C+");

    const budiRow = screen.getByRole("row", { name: /042111002.*Budi Santoso/ });

    expect(
      within(budiRow).getByLabelText("Nilai angka kosong untuk Budi Santoso"),
    ).toHaveTextContent("—");

    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      rosterVersion: 2,
      edits: [
        {
          studentId: secondStudentId,
          revision: null,
          method: "huruf",
          letterGrade: "C+",
        },
      ],
    });

    const submittedEdit = onSave.mock.calls[0]?.[0]?.edits[0];

    expect(submittedEdit).toBeDefined();
    expect(submittedEdit && "numericGrade" in submittedEdit).toBe(false);

    await waitFor(() => {
      expect(within(budiRow).getByText("Tersimpan")).toBeVisible();
    });

    expect(within(budiRow).getByText("Nilai huruf")).toBeVisible();

    const sarahRow = screen.getByRole("row", { name: /042111001.*Sarah Amanda/ });

    expect(within(sarahRow).getByText("88")).toBeVisible();
    expect(within(sarahRow).getByText("Nilai angka")).toBeVisible();
  });

  it("AC-OP-003.03 submits numeric grade 0 and preserves drafts when save returns a conflict", async () => {
    const user = userEvent.setup();

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () =>
      failure("GRADE_SHEET_CONFLICT", "Lembar nilai berubah. Muat ulang dan tinjau perubahan."),
    );

    renderGradeScreen({
      initialSheet: makeSheet([
        {
          studentId: firstStudentId,
          nim: "042111001",
          name: "Sarah Amanda",
          grade: null,
          statusNilai: "belum_input",
        },
      ]),
      onSave,
    });

    const sarahInput = screen.getByLabelText("Nilai angka untuk Sarah Amanda");

    await user.type(sarahInput, "0");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    expect(onSave).toHaveBeenCalledWith({
      rosterVersion: 2,
      edits: [
        {
          studentId: firstStudentId,
          revision: null,
          method: "angka",
          numericGrade: 0,
        },
      ],
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Lembar nilai berubah. Muat ulang dan tinjau perubahan.",
    );
    expect(sarahInput).toHaveValue("0");
    expect(screen.getByLabelText("Huruf untuk Sarah Amanda")).toHaveTextContent("E");
  });

  it("shows a loading state while class context and grade sheet are fetched", () => {
    render(<ClassGradesLoading />);

    const region = screen.getByLabelText("Memuat lembar nilai");

    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region).toHaveTextContent("Memuat lembar nilai...");
  });
});
