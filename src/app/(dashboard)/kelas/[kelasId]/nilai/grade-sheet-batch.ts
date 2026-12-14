import {
  convertNumericGrade,
  parseNumericGradeText,
  validateLetterGradeText,
} from "@/modules/grades/client";
import type { GradeEdit, GradeRow, StoredGrade } from "@/modules/grades";
import type { Issue } from "@/modules/shared";
import { createRowDraft, isRowDirty } from "./grade-sheet-state";
import type { GradeRowDraft, ValidatedGradeBatch } from "./grade-sheet-types";

function buildEditForRow(
  row: GradeRowDraft,
): { ok: true; edit: GradeEdit } | { ok: false; message: string } {
  if (row.draftMethod === "angka") {
    const parsed = parseNumericGradeText(row.numericText);

    if (!parsed.ok) {
      return { ok: false, message: parsed.message };
    }

    return {
      ok: true,
      edit: {
        studentId: row.studentId,
        revision: row.savedGrade?.revision ?? null,
        method: "angka",
        numericGrade: parsed.value,
      },
    };
  }

  const parsedLetter = validateLetterGradeText(row.letterValue);

  if (!parsedLetter.ok) {
    return { ok: false, message: parsedLetter.message };
  }

  return {
    ok: true,
    edit: {
      studentId: row.studentId,
      revision: row.savedGrade?.revision ?? null,
      method: "huruf",
      letterGrade: parsedLetter.value,
    },
  };
}

/** Validate all dirty rows before submission and extract API edit payloads. */
export function validateAndBuildEdits(rows: GradeRowDraft[]): ValidatedGradeBatch {
  const edits: GradeEdit[] = [];
  let hasErrors = false;

  const validatedRows = rows.map((row) => {
    if (!isRowDirty(row)) {
      return { ...row, errorMessage: null };
    }

    const built = buildEditForRow(row);

    if (!built.ok) {
      hasErrors = true;

      return { ...row, errorMessage: built.message };
    }

    edits.push(built.edit);

    return { ...row, errorMessage: null };
  });

  return { validatedRows, edits, hasErrors };
}

function toCommittedStoredGrade(edit: GradeEdit, previous: StoredGrade | null): StoredGrade | null {
  const nextRevision = (previous?.revision ?? 0) + 1;

  if (edit.method === "huruf") {
    return {
      method: "huruf",
      numericGrade: null,
      letterGrade: edit.letterGrade,
      revision: nextRevision,
    };
  }

  const letterGrade = convertNumericGrade(edit.numericGrade);

  if (letterGrade === null) {
    return null;
  }

  return {
    method: "angka",
    numericGrade: edit.numericGrade,
    letterGrade,
    revision: nextRevision,
  };
}

/** Commit saved edits into row state, preserving untouched rows as-is. */
export function commitSavedEdits(rows: GradeRowDraft[], edits: GradeEdit[]): GradeRowDraft[] {
  const editsByStudent = new Map(edits.map((edit) => [edit.studentId, edit]));

  return rows.map((row) => {
    const edit = editsByStudent.get(row.studentId);

    if (!edit) {
      return row;
    }

    const committed = toCommittedStoredGrade(edit, row.savedGrade);

    if (!committed) {
      return row;
    }

    return createRowDraft({
      studentId: row.studentId,
      nim: row.nim,
      name: row.name,
      grade: committed,
      statusNilai: row.statusNilai,
    });
  });
}

/** Map server validation issue paths like `edits.0.numericGrade` onto draft rows. */
export function applyServerIssues(
  rows: GradeRowDraft[],
  edits: GradeEdit[],
  issues: Issue[] | undefined,
): GradeRowDraft[] {
  if (!issues || issues.length === 0) {
    return rows;
  }

  const errorsByStudent = new Map<string, string>();

  for (const issue of issues) {
    const match = issue.field?.match(/^edits\.(\d+)(?:\.|$)/);

    if (!match) continue;

    const edit = edits[Number(match[1])];

    if (edit && !errorsByStudent.has(edit.studentId)) {
      errorsByStudent.set(edit.studentId, issue.message);
    }
  }

  if (errorsByStudent.size === 0) {
    return rows;
  }

  return rows.map((row) => {
    const message = errorsByStudent.get(row.studentId);

    return message ? { ...row, errorMessage: message } : row;
  });
}

export type MergedGradeRows = {
  mergedRows: GradeRowDraft[];
  removedDraftNames: string[];
};

/** Merge a freshly loaded server sheet while keeping unsaved user drafts for active students. */
export function mergeReloadedSheetWithDrafts(
  currentRows: GradeRowDraft[],
  freshRows: GradeRow[],
): MergedGradeRows {
  const dirtyByStudent = new Map<string, GradeRowDraft>();

  for (const row of currentRows) {
    if (isRowDirty(row)) {
      dirtyByStudent.set(row.studentId, row);
    }
  }

  const activeIds = new Set(freshRows.map((row) => row.studentId));
  const removedDraftNames: string[] = [];

  for (const [studentId, row] of dirtyByStudent) {
    if (!activeIds.has(studentId)) {
      removedDraftNames.push(row.name);
    }
  }

  const mergedRows = freshRows.map((freshRow) => {
    const dirtyDraft = dirtyByStudent.get(freshRow.studentId);

    if (!dirtyDraft) {
      return createRowDraft(freshRow);
    }

    return {
      ...dirtyDraft,
      nim: freshRow.nim,
      name: freshRow.name,
      savedGrade: freshRow.grade,
      errorMessage: null,
    };
  });

  return { mergedRows, removedDraftNames };
}
