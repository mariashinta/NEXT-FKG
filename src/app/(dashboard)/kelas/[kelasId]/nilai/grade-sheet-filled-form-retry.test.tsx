// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeRow, GradeSheet } from "@/modules/grades";
import type {
  FilledGradeFormDocumentModel,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import { failure, success, type Result } from "@/modules/shared";
import { GradeSheetScreen } from "./grade-sheet-screen";
import type { GradeSheetScreenProps } from "./grade-sheet-types";

const firstStudentId = "11111111-1111-4111-8111-111111111111";

function makeSheet(rows: GradeRow[], rosterVersion = 2): GradeSheet {
  return { classId: classContextMock.id, rosterVersion, rows };
}

function makeFilledFormModel(
  students: FilledGradeFormDocumentModel["students"],
): FilledGradeFormDocumentModel {
  return {
    kind: "filled-grade-form",
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: classContextMock.pjmk,
      lecturers: classContextMock.lecturers,
    },
    students,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("GradeSheetScreen Formulir Nilai Terisi retries and empty states", () => {
  it("AC-OP-004.01 AC-UMUM.03 clears stale preview when Print or download returns NO_SAVED_GRADES and retries transient failures", async () => {
    const user = userEvent.setup();
    const printSpy = vi.fn<() => void>();
    vi.stubGlobal("print", printSpy);

    const initialModel = makeFilledFormModel([
      {
        studentId: firstStudentId,
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: 88,
        letterGrade: "A",
      },
    ]);

    const onDocumentRefresh = vi
      .fn<() => Promise<Result<OperationalDocumentModel>>>()
      .mockResolvedValueOnce(
        failure("DEPENDENCY_UNAVAILABLE", "Data nilai belum dapat dibaca. Coba lagi."),
      )
      .mockResolvedValueOnce(success(initialModel))
      .mockResolvedValueOnce(
        failure("NO_SAVED_GRADES", "Belum ada nilai tersimpan untuk peserta aktif."),
      );

    const { unmount } = render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialDocumentError={null}
        initialDocumentModel={initialModel}
        initialSheet={makeSheet([
          {
            studentId: firstStudentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: { method: "angka", numericGrade: 88, letterGrade: "A", revision: 1 },
            statusNilai: "belum_input",
          },
        ])}
        onDocumentRefresh={onDocumentRefresh}
      />,
    );

    const previewSection = screen.getByRole("region", {
      name: "Pratinjau Formulir Nilai Terisi",
    });

    await user.click(within(previewSection).getByRole("button", { name: "Print" }));

    expect(printSpy).not.toHaveBeenCalled();
    expect(within(previewSection).getByRole("alert")).toHaveTextContent(
      "Data nilai belum dapat dibaca. Coba lagi.",
    );

    await user.click(within(previewSection).getByRole("button", { name: "Coba lagi" }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(within(previewSection).queryByRole("alert")).toBeNull();

    await user.click(within(previewSection).getByRole("button", { name: "Print" }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(within(previewSection).getByRole("status")).toHaveTextContent(
      "Belum ada nilai tersimpan untuk peserta aktif.",
    );
    expect(
      within(previewSection).queryByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
    ).toBeNull();
    expect(within(previewSection).getByRole("button", { name: "Print" })).toBeDisabled();
    expect(within(previewSection).getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();

    unmount();

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () =>
        Response.json(
          {
            error: {
              code: "NO_SAVED_GRADES",
              message: "Belum ada nilai tersimpan untuk peserta aktif.",
            },
          },
          { status: 422 },
        ),
      ),
    );

    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialDocumentError={null}
        initialDocumentModel={initialModel}
        initialSheet={makeSheet([
          {
            studentId: firstStudentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: { method: "angka", numericGrade: 88, letterGrade: "A", revision: 1 },
            statusNilai: "belum_input",
          },
        ])}
      />,
    );

    const downloadSection = screen.getByRole("region", {
      name: "Pratinjau Formulir Nilai Terisi",
    });

    await user.click(within(downloadSection).getByRole("button", { name: "Unduh Dokumen" }));

    expect(within(downloadSection).getByRole("status")).toHaveTextContent(
      "Belum ada nilai tersimpan untuk peserta aktif.",
    );
    expect(
      within(downloadSection).queryByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
    ).toBeNull();
    expect(within(downloadSection).getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  });

  it("AC-OP-004.02 refreshes the filled form preview on GRADE_SHEET_CONFLICT without leaking unsaved drafts", async () => {
    const user = userEvent.setup();

    const initialModel = makeFilledFormModel([
      {
        studentId: firstStudentId,
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: 75,
        letterGrade: "B+",
      },
    ]);

    const conflictedServerModel = makeFilledFormModel([
      {
        studentId: firstStudentId,
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: 80,
        letterGrade: "B+",
      },
    ]);

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () =>
      failure("GRADE_SHEET_CONFLICT", "Lembar nilai berubah. Muat ulang dan tinjau perubahan."),
    );

    const onReload = vi.fn<NonNullable<GradeSheetScreenProps["onReload"]>>(async () =>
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
          ],
          3,
        ),
      ),
    );

    const onDocumentRefresh = vi
      .fn<() => Promise<Result<OperationalDocumentModel>>>()
      .mockResolvedValueOnce(success(conflictedServerModel));

    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialDocumentError={null}
        initialDocumentModel={initialModel}
        initialSheet={makeSheet([
          {
            studentId: firstStudentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 1 },
            statusNilai: "belum_input",
          },
        ])}
        onDocumentRefresh={onDocumentRefresh}
        onReload={onReload}
        onSave={onSave}
      />,
    );

    const sarahInput = screen.getByLabelText("Nilai angka untuk Sarah Amanda");
    await user.clear(sarahInput);
    await user.type(sarahInput, "92");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Lembar nilai berubah. Muat ulang dan tinjau perubahan.",
    );
    expect(sarahInput).toHaveValue("92");

    const previewSection = screen.getByRole("region", {
      name: "Pratinjau Formulir Nilai Terisi",
    });

    const sarahPreviewRow = within(previewSection).getByRole("row", {
      name: /042111001.*Sarah Amanda/,
    });

    expect(onDocumentRefresh).toHaveBeenCalledTimes(1);
    expect(
      within(sarahPreviewRow)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["1", "042111001", "Sarah Amanda", "80", "B+", ""]);
  });
});
