import { GRADE_STATUS_OPTIONS, LETTER_GRADE_OPTIONS } from "@/modules/grades/client";
import { classTableCell, classTableRow } from "../../class-patterns";
import { effectiveRowMethod, isRowDirty } from "./grade-sheet-state";
import type { GradeInputMethod, GradeRowDraft } from "./grade-sheet-types";

type GradeRowItemProps = {
  index: number;
  row: GradeRowDraft;
  mode: GradeInputMethod;
  isSaving: boolean;
  onNumericChange: (studentId: string, value: string) => void;
  onLetterChange: (studentId: string, value: string) => void;
  onStatusChange: (studentId: string, value: string) => void;
  statusDisabled: boolean;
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
    return "bg-danger-soft text-danger";
  }

  if (isRowDirty(row)) {
    return "bg-warn-soft text-warn";
  }

  if (row.savedGrade !== null) {
    return "bg-ok-soft text-ok";
  }

  return "bg-[#f0f3f6] text-[#506174]";
}

const numericInputClass =
  "min-h-11 w-24 rounded-lg border bg-white px-2.5 text-center text-base text-ink outline-none transition focus:border-blue focus:ring-4 focus:ring-blue-pale";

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
          className={`${numericInputClass} ${
            row.errorMessage ? "border-danger" : "border-[#dce4eb]"
          }`}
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
            className="text-[9px] font-medium text-muted"
          >
            Kosong (—)
          </span>
        ) : null}
      </div>
    );
  }

  if (effectiveMethod === "angka" && row.numericText.trim() !== "") {
    return <span className="font-semibold tabular-nums text-ink">{row.numericText}</span>;
  }

  return (
    <span aria-label={`Nilai angka kosong untuk ${row.name}`} className="font-medium text-muted">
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
        className="inline-flex min-w-6 items-center font-extrabold text-navy"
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
      className={`min-h-11 min-w-[75px] rounded-lg border bg-white px-2.5 text-base text-ink outline-none transition focus:border-blue focus:ring-4 focus:ring-blue-pale ${
        row.errorMessage ? "border-danger" : "border-[#dce4eb]"
      }`}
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

function StatusCell({
  row,
  disabled,
  onStatusChange,
}: {
  row: GradeRowDraft;
  disabled: boolean;
  onStatusChange: (studentId: string, value: string) => void;
}): React.JSX.Element {
  return (
    <select
      aria-label={`Status nilai untuk ${row.name}`}
      className="min-h-9 min-w-[122px] rounded-lg border border-[#dce4eb] bg-white px-2 text-[11px] font-semibold text-ink outline-none transition focus:border-blue focus:ring-4 focus:ring-blue-pale disabled:cursor-wait disabled:opacity-60"
      disabled={disabled}
      onChange={(event) => onStatusChange(row.studentId, event.currentTarget.value)}
      value={row.statusNilai}
    >
      {GRADE_STATUS_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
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
  onStatusChange,
  statusDisabled,
}: GradeRowItemProps): React.JSX.Element {
  const effectiveMethod = effectiveRowMethod(row);
  const errorId = `grade-error-${row.studentId}`;

  return (
    <tr
      className={`${classTableRow} align-top ${row.errorMessage ? "bg-danger-soft/40" : ""}`}
      data-invalid={row.errorMessage ? "true" : undefined}
    >
      <td className={`${classTableCell} tabular-nums text-muted`}>{index + 1}</td>
      <td className={`${classTableCell} font-bold tabular-nums text-navy`}>{row.nim}</td>
      <td className={`${classTableCell} whitespace-normal font-semibold`}>
        <p className="break-words">{row.name}</p>
        {row.errorMessage ? (
          <p className="mt-1 text-[10px] font-semibold text-danger" id={errorId} role="alert">
            {row.errorMessage}
          </p>
        ) : null}
      </td>
      <td className={classTableCell}>
        <NumericCell
          errorId={errorId}
          isSaving={isSaving}
          mode={mode}
          onNumericChange={onNumericChange}
          row={row}
        />
      </td>
      <td className={classTableCell}>
        <LetterCell
          errorId={errorId}
          isSaving={isSaving}
          mode={mode}
          onLetterChange={onLetterChange}
          row={row}
        />
      </td>
      <td className={classTableCell}>
        <StatusCell
          disabled={isSaving || statusDisabled}
          onStatusChange={onStatusChange}
          row={row}
        />
      </td>
      <td className={classTableCell}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-extrabold ${rowStatusBadgeClass(row)}`}
          >
            <span aria-hidden="true" className="size-[5px] rounded-full bg-current" />
            {rowStatusText(row)}
          </span>
          <span className="text-[10px] text-muted">{methodLabel(effectiveMethod)}</span>
        </div>
      </td>
    </tr>
  );
}
