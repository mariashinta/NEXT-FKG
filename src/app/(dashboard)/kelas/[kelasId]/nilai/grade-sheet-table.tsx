import { describeValidationSummary } from "./grade-sheet-state";
import { GradeTableRow } from "./grade-sheet-row";
import type { GradeInputMethod, GradeRowDraft } from "./grade-sheet-types";

type GradeTableProps = {
  rows: GradeRowDraft[];
  mode: GradeInputMethod;
  isSaving: boolean;
  onNumericChange: (studentId: string, value: string) => void;
  onLetterChange: (studentId: string, value: string) => void;
  onSave: () => void;
};

export function GradeSheetTable({
  rows,
  mode,
  isSaving,
  onNumericChange,
  onLetterChange,
  onSave,
}: GradeTableProps): React.JSX.Element {
  const validationSummary = describeValidationSummary(rows);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3" scope="col">
                No
              </th>
              <th className="px-4 py-3" scope="col">
                NIM
              </th>
              <th className="px-4 py-3" scope="col">
                Nama Mahasiswa
              </th>
              <th className="px-4 py-3" scope="col">
                Nilai Angka
              </th>
              <th className="px-4 py-3" scope="col">
                {mode === "huruf" ? "Nilai huruf" : "Konversi huruf"}
              </th>
              <th className="px-4 py-3" scope="col">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, index) => (
              <GradeTableRow
                index={index}
                isSaving={isSaving}
                key={row.studentId}
                mode={mode}
                onLetterChange={onLetterChange}
                onNumericChange={onNumericChange}
                row={row}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div
        className="flex flex-wrap items-center justify-end gap-4 border-t border-slate-200 bg-slate-50 px-4 py-3"
        data-testid="grade-sheet-footer"
      >
        <p className="text-sm text-slate-700">
          {rows.length} mahasiswa · {validationSummary}
        </p>
        <button
          className="min-h-11 rounded-xl bg-teal-800 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={isSaving}
          onClick={onSave}
          type="button"
        >
          {isSaving ? "Menyimpan..." : "Simpan nilai"}
        </button>
      </div>
    </div>
  );
}
