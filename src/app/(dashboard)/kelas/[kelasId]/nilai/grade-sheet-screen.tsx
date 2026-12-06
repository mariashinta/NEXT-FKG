"use client";

import { useState } from "react";
import type { GradeEdit } from "@/modules/grades";
import {
  applyServerIssues,
  commitSavedEdits,
  mergeReloadedSheetWithDrafts,
  validateAndBuildEdits,
} from "./grade-sheet-batch";
import { GradeSheetHeader } from "./grade-sheet-header";
import { applyLetterInput, applyNumericInput, createRowDraft } from "./grade-sheet-state";
import { GradeSheetTable } from "./grade-sheet-table";
import type { GradeInputMethod, GradeRowDraft, GradeSheetScreenProps } from "./grade-sheet-types";

function modeHint(mode: GradeInputMethod): string {
  if (mode === "huruf") {
    return "Pilih nilai huruf secara langsung. Nilai angka tidak dibuat otomatis; baris lain yang tidak diubah tetap tersimpan.";
  }

  return "Nilai huruf dihitung otomatis sesuai rentang konversi. Metode ini berlaku pada baris yang diubah.";
}

export function GradeSheetScreen({
  classItem,
  initialSheet,
  onSave,
  onReload,
}: GradeSheetScreenProps): React.JSX.Element {
  const [mode, setMode] = useState<GradeInputMethod>("angka");
  const [rosterVersion, setRosterVersion] = useState(initialSheet.rosterVersion);
  const [rows, setRows] = useState<GradeRowDraft[]>(() => initialSheet.rows.map(createRowDraft));
  const [isSaving, setIsSaving] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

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

  async function applySavedResult(edits: GradeEdit[], savedCount: number): Promise<void> {
    if (!onReload) {
      setRows((current) => commitSavedEdits(current, edits));
      setFormMessage(`${savedCount} perubahan nilai berhasil disimpan.`);

      return;
    }

    try {
      const reloaded = await onReload();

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
      setFormError(conflictMessage);

      return;
    }

    try {
      const reloaded = await onReload();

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
    <main className="space-y-6">
      <GradeSheetHeader classItem={classItem} />

      <section
        aria-label="Pemilihan metode penilaian"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:gap-4 sm:p-6"
      >
        <div className="grid w-full min-w-0 gap-2 sm:w-72 sm:shrink-0">
          <label className="text-sm font-semibold text-slate-800" htmlFor="score-entry-mode">
            Jenis input nilai
          </label>
          <select
            aria-describedby="score-mode-hint"
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            disabled={isSaving}
            id="score-entry-mode"
            onChange={(event) => {
              const value = event.currentTarget.value === "huruf" ? "huruf" : "angka";

              setMode(value);
            }}
            value={mode}
          >
            <option value="angka">Nilai angka</option>
            <option value="huruf">Nilai huruf</option>
          </select>
        </div>
        <p className="min-w-0 flex-1 text-sm leading-6 text-slate-600" id="score-mode-hint">
          {modeHint(mode)}
        </p>
      </section>

      <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-900">
        A ≥ 85 · B+ ≥ 75 · B ≥ 65 · C+ ≥ 55 · C ≥ 45 · D ≥ 35 · E &lt; 35. Nilai disimpan setelah
        konfirmasi.
      </p>

      {formError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-800"
          role="alert"
        >
          {formError}
        </p>
      ) : null}

      {formMessage ? (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-900"
          role="status"
        >
          {formMessage}
        </p>
      ) : null}

      <section
        aria-labelledby="grade-sheet-table-heading"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div>
          <h2 className="text-lg font-bold text-slate-950" id="grade-sheet-table-heading">
            Daftar Nilai Mahasiswa
          </h2>
          {rows.length > 0 && !hasSavedGrades ? (
            <p className="mt-1 text-sm text-slate-600">
              Belum ada nilai tersimpan untuk mahasiswa pada kelas ini.
            </p>
          ) : null}
        </div>

        {rows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
            Daftar peserta untuk input nilai belum tersedia.
          </p>
        ) : (
          <GradeSheetTable
            isSaving={isSaving}
            mode={mode}
            onLetterChange={handleLetterChange}
            onNumericChange={handleNumericChange}
            onSave={() => void handleSave()}
            rows={rows}
          />
        )}
      </section>
    </main>
  );
}
