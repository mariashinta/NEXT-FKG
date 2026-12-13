"use client";

import { useState } from "react";
import { GRADE_STATUS_OPTIONS, statusNilaiLabel } from "@/modules/grades/client";
import type { GradeEdit, StatusNilai } from "@/modules/grades";
import { FilledGradeFormSection } from "./filled-grade-form-section";
import {
  applyServerIssues,
  commitSavedEdits,
  mergeReloadedSheetWithDrafts,
  validateAndBuildEdits,
} from "./grade-sheet-batch";
import { GradeSheetHeader, GradeSheetModeControls } from "./grade-sheet-header";
import {
  applyLetterInput,
  applyNumericInput,
  applyStatusInput,
  createRowDraft,
} from "./grade-sheet-state";
import { GradeSheetTable } from "./grade-sheet-table";
import type { GradeInputMethod, GradeRowDraft, GradeSheetScreenProps } from "./grade-sheet-types";
import { useFilledGradeFormState } from "./use-filled-grade-form-state";

export function GradeSheetScreen({
  classItem,
  edit = null,
  editOptionsError = null,
  initialSheet,
  initialDocumentModel,
  initialDocumentError,
  onSave,
  onSaveStatus,
  onReload,
  onDocumentRefresh,
}: GradeSheetScreenProps): React.JSX.Element {
  const [mode, setMode] = useState<GradeInputMethod>("angka");
  const [rosterVersion, setRosterVersion] = useState(initialSheet.rosterVersion);
  const [rows, setRows] = useState<GradeRowDraft[]>(() => initialSheet.rows.map(createRowDraft));
  const [isSaving, setIsSaving] = useState(false);
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const documentState = useFilledGradeFormState({
    initialError: initialDocumentError,
    initialModel: initialDocumentModel,
    onRefresh: onDocumentRefresh,
  });

  const hasSavedGrades = rows.some((row) => row.savedGrade !== null);

  function handleNumericChange(studentId: string, value: string): void {
    setFormError(null);
    setFormMessage(null);
    setRows((current) =>
      current.map((row) => (row.studentId === studentId ? applyNumericInput(row, value) : row)),
    );
  }

  function handleLetterChange(studentId: string, value: string): void {
    setFormError(null);
    setFormMessage(null);
    setRows((current) =>
      current.map((row) => (row.studentId === studentId ? applyLetterInput(row, value) : row)),
    );
  }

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

  async function applySavedResult(edits: GradeEdit[], savedCount: number): Promise<void> {
    if (!onReload) {
      setRows((current) => commitSavedEdits(current, edits));
      setFormMessage(`${savedCount} perubahan nilai berhasil disimpan.`);
      await documentState.refreshAfterSave();

      return;
    }

    try {
      const [reloaded] = await Promise.all([onReload(), documentState.refreshAfterSave()]);

      if (reloaded.ok) {
        setRosterVersion(reloaded.data.rosterVersion);
        setRows(reloaded.data.rows.map(createRowDraft));
        setFormMessage(`${savedCount} perubahan nilai berhasil disimpan.`);

        return;
      }

      setRows((current) => commitSavedEdits(current, edits));
      setFormMessage(`${savedCount} perubahan nilai berhasil disimpan.`);
      setFormError(reloaded.error.message);
    } catch {
      setRows((current) => commitSavedEdits(current, edits));
      setFormMessage(`${savedCount} perubahan nilai berhasil disimpan.`);
      setFormError("Lembar terbaru belum dapat dimuat ulang.");
    }
  }

  async function handleConflict(conflictMessage: string): Promise<void> {
    if (!onReload) {
      await documentState.refreshAfterSave();
      setFormError(conflictMessage);

      return;
    }

    try {
      const [reloaded] = await Promise.all([onReload(), documentState.refreshAfterSave()]);

      if (!reloaded.ok) {
        setFormError(conflictMessage);

        return;
      }

      const merged = mergeReloadedSheetWithDrafts(rows, reloaded.data.rows);
      setRosterVersion(reloaded.data.rosterVersion);
      setRows(merged.mergedRows);

      const removalNote =
        merged.removedDraftNames.length > 0
          ? ` Peserta tidak lagi aktif di roster: ${merged.removedDraftNames.join(", ")}.`
          : "";

      setFormError(conflictMessage + removalNote);
    } catch {
      setFormError(conflictMessage);
    }
  }

  async function handleSave(): Promise<void> {
    if (isSaving) return;

    const { validatedRows, edits, hasErrors } = validateAndBuildEdits(rows);

    setRows(validatedRows);
    setFormMessage(null);

    if (hasErrors) {
      setFormError("Periksa kembali baris nilai yang ditandai sebelum menyimpan.");

      return;
    }

    if (edits.length === 0) {
      setFormError("Belum ada perubahan nilai untuk disimpan.");

      return;
    }

    setFormError(null);

    if (!onSave) {
      setRows((current) => commitSavedEdits(current, edits));
      setFormMessage("Perubahan nilai diterapkan pada pratinjau sesi ini.");

      return;
    }

    setIsSaving(true);

    try {
      const result = await onSave({ rosterVersion, edits });

      if (!result.ok) {
        if (result.error.code === "GRADE_SHEET_CONFLICT") {
          await handleConflict(result.error.message);

          return;
        }

        setRows((current) => applyServerIssues(current, edits, result.error.issues));
        setFormError(result.error.message);

        return;
      }

      await applySavedResult(edits, result.data.savedCount);
    } catch {
      setFormError("Nilai belum dapat diproses. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="space-y-[13px]">
      <GradeSheetHeader classItem={classItem} edit={edit} editOptionsError={editOptionsError} />

      <GradeSheetModeControls disabled={isSaving} mode={mode} onModeChange={setMode} />

      {formError ? (
        <p
          className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[11px] font-medium leading-[1.5] text-danger"
          role="alert"
        >
          {formError}
        </p>
      ) : null}

      {formMessage ? (
        <p
          className="rounded-[9px] border border-[#cde8d9] bg-[#f1faf4] px-[13px] py-[11px] text-[11px] font-medium leading-[1.5] text-[#28734f]"
          role="status"
        >
          {formMessage}
        </p>
      ) : null}

      <section
        aria-labelledby="grade-sheet-table-heading"
        className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
      >
        <div className="p-[18px] pb-0">
          <h2
            className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
            id="grade-sheet-table-heading"
          >
            Daftar Nilai Mahasiswa
          </h2>
          {rows.length > 0 && !hasSavedGrades ? (
            <p className="mt-1 text-[10px] text-muted">
              Belum ada nilai tersimpan untuk mahasiswa pada kelas ini.
            </p>
          ) : null}
        </div>

        {rows.length === 0 ? (
          <p className="px-[13px] py-8 text-center text-[11px] text-muted">
            Daftar peserta untuk input nilai belum tersedia.
          </p>
        ) : (
          <div className="mt-[14px]">
            <GradeSheetTable
              isSaving={isSaving}
              mode={mode}
              onLetterChange={handleLetterChange}
              onNumericChange={handleNumericChange}
              onSave={() => void handleSave()}
              onStatusChange={(studentId, value) => void handleStatusChange(studentId, value)}
              rows={rows}
              statusSaving={statusSavingId !== null}
            />
          </div>
        )}
      </section>

      <FilledGradeFormSection
        actionError={documentState.actionError}
        canRetryPreview={documentState.canRetryPreview}
        classId={classItem.id}
        hasDownloadRetry={documentState.hasDownloadRetry}
        isRetrying={documentState.isRetrying}
        model={documentState.model}
        onClearError={documentState.clearErrors}
        onDownloadError={documentState.handleDownloadError}
        onPrintRefresh={documentState.refreshBeforePrint}
        onRetry={() => void documentState.handleRetry()}
        previewError={documentState.previewError}
      />
    </main>
  );
}
