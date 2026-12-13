import {
  convertNumericGrade,
  parseNumericGradeText,
  validateLetterGradeText,
} from "@/modules/grades/client";
import type { GradeRow, StatusNilai } from "@/modules/grades";
import type { GradeInputMethod, GradeRowDraft } from "./grade-sheet-types";

/** Create an initial draft row from a server GradeRow snapshot. */
export function createRowDraft(row: GradeRow): GradeRowDraft {
  if (row.grade === null) {
    return {
      studentId: row.studentId,
      nim: row.nim,
      name: row.name,
      savedGrade: null,
      draftMethod: null,
      numericText: "",
      letterValue: "",
      statusNilai: row.statusNilai,
      errorMessage: null,
    };
  }

  return {
    studentId: row.studentId,
    nim: row.nim,
    name: row.name,
    savedGrade: row.grade,
    draftMethod: null,
    numericText: row.grade.method === "angka" ? String(row.grade.numericGrade) : "",
    letterValue: row.grade.letterGrade,
    statusNilai: row.statusNilai,
    errorMessage: null,
  };
}

/** Apply a status change without touching the saved or drafted grade values. */
export function applyStatusInput(row: GradeRowDraft, statusNilai: StatusNilai): GradeRowDraft {
  return { ...row, statusNilai };
}

/** Return the active input method governing a row right now. */
export function effectiveRowMethod(row: GradeRowDraft): GradeInputMethod | null {
  return row.draftMethod ?? row.savedGrade?.method ?? null;
}

/** Return whether a row has unsaved user changes compared to its saved grade. */
export function isRowDirty(row: GradeRowDraft): boolean {
  if (row.draftMethod === null) {
    return false;
  }

  if (row.savedGrade === null) {
    const emptyNumeric = row.draftMethod === "angka" && row.numericText.trim() === "";
    const emptyLetter = row.draftMethod === "huruf" && row.letterValue === "";

    return !(emptyNumeric || emptyLetter);
  }

  if (row.draftMethod !== row.savedGrade.method) {
    return true;
  }

  if (row.draftMethod === "huruf") {
    return row.letterValue !== row.savedGrade.letterGrade;
  }

  const parsed = parseNumericGradeText(row.numericText);

  if (!parsed.ok) {
    return true;
  }

  return parsed.value !== row.savedGrade.numericGrade;
}

/** Validate a numeric draft update and return the updated row state. */
export function applyNumericInput(row: GradeRowDraft, numericText: string): GradeRowDraft {
  const nextRow: GradeRowDraft = {
    ...row,
    draftMethod: "angka",
    numericText,
    errorMessage: null,
  };

  if (row.savedGrade === null && numericText.trim() === "") {
    return { ...nextRow, draftMethod: null, letterValue: "" };
  }

  const parsed = parseNumericGradeText(numericText);

  if (!parsed.ok) {
    return {
      ...nextRow,
      letterValue: "",
      errorMessage: parsed.message,
    };
  }

  const letterGrade = convertNumericGrade(parsed.value);

  return {
    ...nextRow,
    letterValue: letterGrade ?? "",
    errorMessage: null,
  };
}

/** Validate a letter draft update and return the updated row state. */
export function applyLetterInput(row: GradeRowDraft, letterValue: string): GradeRowDraft {
  const nextRow: GradeRowDraft = {
    ...row,
    draftMethod: "huruf",
    numericText: "",
    letterValue,
    errorMessage: null,
  };

  if (row.savedGrade === null && letterValue === "") {
    return { ...nextRow, draftMethod: null };
  }

  const parsed = validateLetterGradeText(letterValue);

  if (!parsed.ok) {
    return {
      ...nextRow,
      errorMessage: parsed.message,
    };
  }

  return nextRow;
}

/** Describe the current validation summary shown beside the save button. */
export function describeValidationSummary(rows: GradeRowDraft[]): string {
  const invalidCount = rows.filter((row) => row.errorMessage !== null).length;

  if (invalidCount > 0) {
    return `${invalidCount} baris perlu diperbaiki · nilai tidak valid ditolak`;
  }

  const changedCount = rows.filter(isRowDirty).length;

  if (changedCount > 0) {
    return `${changedCount} perubahan siap disimpan · nilai valid`;
  }

  return "nilai di luar rentang ditolak · validasi per baris aktif";
}
