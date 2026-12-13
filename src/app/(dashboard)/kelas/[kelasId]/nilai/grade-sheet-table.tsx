import { classFooter, classPrimaryButton, classTableHeadCell } from "../../class-patterns";
import { GradeTableRow } from "./grade-sheet-row";
import { describeValidationSummary } from "./grade-sheet-state";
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
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[660px] border-collapse text-left">
          <caption className="sr-only">Daftar Nilai Mahasiswa</caption>
          <thead>
            <tr>
              <th className={classTableHeadCell} scope="col">
                No
              </th>
              <th className={classTableHeadCell} scope="col">
                NIM
              </th>
              <th className={classTableHeadCell} scope="col">
                Nama Mahasiswa
              </th>
              <th className={classTableHeadCell} scope="col">
                Nilai Angka
              </th>
              <th className={classTableHeadCell} scope="col">
                {mode === "huruf" ? "Nilai huruf" : "Konversi huruf"}
              </th>
              <th className={classTableHeadCell} scope="col">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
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

      <footer className={classFooter} data-testid="grade-sheet-footer">
        <p className="text-[10px] text-muted">
          {rows.length} mahasiswa · {validationSummary}
        </p>
        <button className={classPrimaryButton} disabled={isSaving} onClick={onSave} type="button">
          {isSaving ? "Menyimpan..." : "Simpan nilai"}
        </button>
      </footer>
    </>
  );
}
