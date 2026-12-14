"use client";

import { useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { GRADE_STATUS_OPTIONS, statusNilaiLabel } from "@/modules/grades/client";
import type { StatusNilai } from "@/modules/grades";
import { applyStatusInput } from "./grade-sheet-state";
import type { GradeRowDraft, GradeStatusSaveHandler } from "./grade-sheet-types";

type UseGradeSheetStatusOptions = {
  rows: GradeRowDraft[];
  setRows: Dispatch<SetStateAction<GradeRowDraft[]>>;
  onSaveStatus?: GradeStatusSaveHandler;
  setFormMessage: (message: string | null) => void;
  setFormError: (message: string | null) => void;
};

/** Save one row's status while keeping the optimistic value and rollback in one place. */
export function useGradeSheetStatus({
  rows,
  setRows,
  onSaveStatus,
  setFormMessage,
  setFormError,
}: UseGradeSheetStatusOptions) {
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null);

  async function handleStatusChange(studentId: string, value: string): Promise<void> {
    const option = GRADE_STATUS_OPTIONS.find((candidate) => candidate.value === value);

    if (!option || statusSavingId !== null) return;

    const current = rows.find((row) => row.studentId === studentId);

    if (!current || current.statusNilai === option.value) return;

    const previousStatus: StatusNilai = current.statusNilai;

    setFormError(null);
    setFormMessage(null);
    setRows((rowsNow) =>
      rowsNow.map((row) =>
        row.studentId === studentId ? applyStatusInput(row, option.value) : row,
      ),
    );

    if (!onSaveStatus) {
      setFormMessage(`Status nilai ${option.label} tersimpan.`);

      return;
    }

    setStatusSavingId(studentId);

    try {
      const result = await onSaveStatus({ studentId, status: option.value });

      if (!result.ok) {
        setRows((rowsNow) =>
          rowsNow.map((row) =>
            row.studentId === studentId ? applyStatusInput(row, previousStatus) : row,
          ),
        );
        setFormError(result.error.message);

        return;
      }

      setFormMessage(`Status nilai ${statusNilaiLabel(result.data.statusNilai)} tersimpan.`);
    } catch {
      setRows((rowsNow) =>
        rowsNow.map((row) =>
          row.studentId === studentId ? applyStatusInput(row, previousStatus) : row,
        ),
      );
      setFormError("Status nilai belum dapat disimpan. Coba lagi.");
    } finally {
      setStatusSavingId(null);
    }
  }

  return { handleStatusChange, statusSaving: statusSavingId !== null };
}
