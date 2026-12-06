import { LETTER_GRADE_OPTIONS } from "@/modules/grades/client";
import { effectiveRowMethod, isRowDirty } from "./grade-sheet-state";
import type { GradeInputMethod, GradeRowDraft } from "./grade-sheet-types";

type GradeRowItemProps = {
  index: number;
  row: GradeRowDraft;
  mode: GradeInputMethod;
  isSaving: boolean;
  onNumericChange: (studentId: string, value: string) => void;
  onLetterChange: (studentId: string, value: string) => void;
};

function methodLabel(method: GradeInputMethod | null): string {
  if (method === "angka") return "Nilai angka";

  if (method === "huruf") return "Nilai huruf";

  return "Belum dinilai";
}

function rowStatusText(row: GradeRowDraft): string {
  if (row.errorMessage) return "Perlu diperbaiki";

  if (isRowDirty(row)) return "Belum disimpan";

  if (row.savedGrade !== null) return "Tersimpan";

  return "Kosong";
}

function rowStatusBadgeClass(row: GradeRowDraft): string {
  if (row.errorMessage) {
    return "bg-rose-50 text-rose-800 border-rose-200";
  }

  if (isRowDirty(row)) {
    return "bg-amber-50 text-amber-900 border-amber-200";
  }

  if (row.savedGrade !== null) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }

  return "bg-slate-100 text-slate-700 border-slate-200";
}

function NumericCell({
  row,
  mode,
  isSaving,
  errorId,
  onNumericChange,
}: {
  row: GradeRowDraft;
  mode: GradeInputMethod;
  isSaving: boolean;
  errorId: string;
  onNumericChange: (studentId: string, value: string) => void;
}): React.JSX.Element {
  const effectiveMethod = effectiveRowMethod(row);

  if (mode === "angka") {
    return (
      <div className="flex flex-col items-start gap-1">
        <input
          aria-describedby={row.errorMessage ? errorId : undefined}
          aria-invalid={Boolean(row.errorMessage)}
          aria-label={`Nilai angka untuk ${row.name}`}
          className={
            row.errorMessage
              ? "min-h-11 w-28 rounded-xl border border-rose-500 bg-white px-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
              : "min-h-11 w-28 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          }
          disabled={isSaving}
          inputMode="decimal"
          onChange={(event) => onNumericChange(row.studentId, event.currentTarget.value)}
          placeholder="—"
          type="text"
          value={row.numericText}
        />
        {effectiveMethod === "huruf" && row.numericText === "" ? (
          <span
            aria-label={`Nilai angka kosong untuk ${row.name}`}
            className="text-xs font-medium text-slate-500"
          >
            Kosong (—)
          </span>
        ) : null}
      </div>
    );
  }

  if (effectiveMethod === "angka" && row.numericText.trim() !== "") {
    return <span className="font-medium text-slate-900">{row.numericText}</span>;
  }

  return (
    <span
      aria-label={`Nilai angka kosong untuk ${row.name}`}
      className="font-medium text-slate-500"
    >
      —
    </span>
  );
}

function LetterCell({
  row,
  mode,
  isSaving,
  errorId,
  onLetterChange,
}: {
  row: GradeRowDraft;
  mode: GradeInputMethod;
  isSaving: boolean;
  errorId: string;
  onLetterChange: (studentId: string, value: string) => void;
}): React.JSX.Element {
  if (mode === "angka") {
    return (
      <span
        aria-label={`Huruf untuk ${row.name}`}
        className="inline-flex min-w-8 items-center font-bold text-teal-900"
      >
        {row.letterValue || "—"}
      </span>
    );
  }

  return (
    <select
      aria-describedby={row.errorMessage ? errorId : undefined}
      aria-invalid={Boolean(row.errorMessage)}
      aria-label={`Nilai huruf untuk ${row.name}`}
      className={
        row.errorMessage
          ? "min-h-11 rounded-xl border border-rose-500 bg-white px-3 text-base text-slate-900"
          : "min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
      }
      disabled={isSaving}
      onChange={(event) => onLetterChange(row.studentId, event.currentTarget.value)}
      value={row.letterValue}
    >
      <option value="">Pilih nilai</option>
      {LETTER_GRADE_OPTIONS.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

export function GradeTableRow({
  index,
  row,
  mode,
  isSaving,
  onNumericChange,
  onLetterChange,
}: GradeRowItemProps): React.JSX.Element {
  const effectiveMethod = effectiveRowMethod(row);
  const errorId = `grade-error-${row.studentId}`;

  return (
    <tr
      className={row.errorMessage ? "bg-rose-50/70 align-top" : "align-top text-slate-700"}
      data-invalid={row.errorMessage ? "true" : undefined}
    >
      <td className="px-4 py-3 text-slate-600">{index + 1}</td>
      <td className="px-4 py-3 font-medium text-slate-900">{row.nim}</td>
      <td className="min-w-0 break-words px-4 py-3 font-medium text-slate-900">
        <p className="break-words">{row.name}</p>
        {row.errorMessage ? (
          <p className="mt-1 text-xs font-semibold text-rose-700" id={errorId} role="alert">
            {row.errorMessage}
          </p>
        ) : null}
      </td>
      <td className="px-4 py-3">
        <NumericCell
          errorId={errorId}
          isSaving={isSaving}
          mode={mode}
          onNumericChange={onNumericChange}
          row={row}
        />
      </td>
      <td className="px-4 py-3">
        <LetterCell
          errorId={errorId}
          isSaving={isSaving}
          mode={mode}
          onLetterChange={onLetterChange}
          row={row}
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${rowStatusBadgeClass(row)}`}
          >
            {rowStatusText(row)}
          </span>
          <span className="text-xs text-slate-600">{methodLabel(effectiveMethod)}</span>
        </div>
      </td>
    </tr>
  );
}
