// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeEdits, GradeRow, GradeSheet } from "@/modules/grades";
import { failure, success } from "@/modules/shared";
import { GradeSheetScreen } from "./grade-sheet-screen";
import type { GradeSheetScreenProps } from "./grade-sheet-types";

const firstStudentId = "11111111-1111-4111-8111-111111111111";
const secondStudentId = "22222222-2222-4222-8222-222222222222";
const thirdStudentId = "33333333-3333-4333-8333-333333333333";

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
      onReload={overrides.onReload}
      onSave={overrides.onSave}
    />,
  );
}

afterEach(cleanup);

describe("GradeSheetScreen reload and conflict recovery", () => {
  it("AC-OP-003.05 reloads the grade sheet after save and submits the reloaded version and revision on subsequent edits", async () => {
    const user = userEvent.setup();
    const submittedBatches: GradeEdits[] = [];

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async (input) => {
      submittedBatches.push(input);

      return success({ savedCount: input.edits.length });
    });

    const onReload = vi.fn<NonNullable<GradeSheetScreenProps["onReload"]>>(async () =>
      success(
        makeSheet(
          [
            {
              studentId: firstStudentId,
              nim: "042111001",
              name: "Sarah Amanda",
              grade: { method: "angka", numericGrade: 88, letterGrade: "A", revision: 1 },
              statusNilai: "belum_input",
            },
            {
              studentId: secondStudentId,
              nim: "042111002",
              name: "Budi Santoso",
              grade: { method: "huruf", numericGrade: null, letterGrade: "B", revision: 3 },
              statusNilai: "belum_input",
            },
          ],
          5,
        ),
      ),
    );

    renderGradeScreen({
      initialSheet: makeSheet(
        [
          {
            studentId: firstStudentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: null,
            statusNilai: "belum_input",
          },
        ],
        2,
      ),
      onSave,
      onReload,
    });

    await user.type(screen.getByLabelText("Nilai angka untuk Sarah Amanda"), "88");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    await waitFor(() => {
      expect(onReload).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByRole("row", { name: /042111002.*Budi Santoso/ })).toBeVisible();

    const sarahInput = screen.getByLabelText("Nilai angka untuk Sarah Amanda");

    await user.clear(sarahInput);
    await user.type(sarahInput, "92");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(2);
    });

    expect(submittedBatches).toEqual([
      {
        rosterVersion: 2,
        edits: [{ studentId: firstStudentId, revision: null, method: "angka", numericGrade: 88 }],
      },
      {
        rosterVersion: 5,
        edits: [{ studentId: firstStudentId, revision: 1, method: "angka", numericGrade: 92 }],
      },
    ]);

    const budiRow = screen.getByRole("row", { name: /042111002.*Budi Santoso/ });

    expect(within(budiRow).getByText("B")).toBeVisible();
  });

  it("AC-OP-003.05 reloads the latest sheet on GRADE_SHEET_CONFLICT while keeping drafts so retry succeeds", async () => {
    const user = userEvent.setup();
    const submittedBatches: GradeEdits[] = [];

    const onSave = vi
      .fn<NonNullable<GradeSheetScreenProps["onSave"]>>()
      .mockImplementationOnce(async (input) => {
        submittedBatches.push(input);

        return failure(
          "GRADE_SHEET_CONFLICT",
          "Lembar nilai berubah. Muat ulang dan tinjau perubahan.",
        );
      })
      .mockImplementationOnce(async (input) => {
        submittedBatches.push(input);

        return success({ savedCount: input.edits.length });
      });

    const onReload = vi
      .fn<NonNullable<GradeSheetScreenProps["onReload"]>>()
      .mockResolvedValueOnce(
        success(
          makeSheet(
            [
              {
                studentId: firstStudentId,
                nim: "042111001",
                name: "Sarah Amanda",
                grade: { method: "angka", numericGrade: 80, letterGrade: "B+", revision: 2 },
                statusNilai: "belum_input",
              },
              {
                studentId: secondStudentId,
                nim: "042111002",
                name: "Budi Santoso",
                grade: { method: "huruf", numericGrade: null, letterGrade: "B", revision: 1 },
                statusNilai: "belum_input",
              },
              {
                studentId: thirdStudentId,
                nim: "042111003",
                name: "Citra Dewi",
                grade: null,
                statusNilai: "belum_input",
              },
            ],
            3,
          ),
        ),
      )
      .mockResolvedValueOnce(
        success(
          makeSheet(
            [
              {
                studentId: firstStudentId,
                nim: "042111001",
                name: "Sarah Amanda",
                grade: { method: "angka", numericGrade: 92, letterGrade: "A", revision: 3 },
                statusNilai: "belum_input",
              },
              {
                studentId: secondStudentId,
                nim: "042111002",
                name: "Budi Santoso",
                grade: { method: "huruf", numericGrade: null, letterGrade: "B", revision: 1 },
                statusNilai: "belum_input",
              },
              {
                studentId: thirdStudentId,
                nim: "042111003",
                name: "Citra Dewi",
                grade: null,
                statusNilai: "belum_input",
              },
            ],
            3,
          ),
        ),
      );

    renderGradeScreen({
      initialSheet: makeSheet(
        [
          {
            studentId: firstStudentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 1 },
            statusNilai: "belum_input",
          },
          {
            studentId: secondStudentId,
            nim: "042111002",
            name: "Budi Santoso",
            grade: null,
            statusNilai: "belum_input",
          },
        ],
        2,
      ),
      onSave,
      onReload,
    });

    const sarahInput = screen.getByLabelText("Nilai angka untuk Sarah Amanda");

    await user.clear(sarahInput);
    await user.type(sarahInput, "92");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Lembar nilai berubah. Muat ulang dan tinjau perubahan.",
    );
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Nilai angka untuk Sarah Amanda")).toHaveValue("92");
    expect(screen.getByLabelText("Huruf untuk Sarah Amanda")).toHaveTextContent("A");
    expect(screen.getByRole("row", { name: /042111003.*Citra Dewi/ })).toBeVisible();

    const budiRow = screen.getByRole("row", { name: /042111002.*Budi Santoso/ });

    expect(within(budiRow).getByText("B")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(2);
    });

    expect(submittedBatches).toEqual([
      {
        rosterVersion: 2,
        edits: [{ studentId: firstStudentId, revision: 1, method: "angka", numericGrade: 92 }],
      },
      {
        rosterVersion: 3,
        edits: [{ studentId: firstStudentId, revision: 2, method: "angka", numericGrade: 92 }],
      },
    ]);
  });
});
