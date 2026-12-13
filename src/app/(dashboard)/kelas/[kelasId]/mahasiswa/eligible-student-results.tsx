"use client";

import type { UUID } from "@/modules/classes";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import type { Page } from "@/modules/shared";
import {
  classDangerSmallButton,
  classTableHeadCell,
  classTableRow,
  classTableCell,
} from "../../class-patterns";

type EligibleResultsProps = {
  eligiblePage: Page<StudentDto> | null;
  enrolledIds: Set<UUID>;
  isLoading: boolean;
  isSaving: boolean;
  loadError: string | null;
  onRetry: () => void;
  onToggle: (studentId: UUID, checked: boolean) => void;
  programs: ProgramDto[];
  selectedIds: Set<UUID>;
};

function eligibleStudentLabel(student: StudentDto): string {
  return `${student.nim} — ${student.name}`;
}

function programName(programs: ProgramDto[], programId: string): string {
  return programs.find(({ id }) => id === programId)?.name ?? "—";
}

export function EligibleStudentResults({
  eligiblePage,
  enrolledIds,
  isLoading,
  isSaving,
  loadError,
  onRetry,
  onToggle,
  programs,
  selectedIds,
}: EligibleResultsProps): React.JSX.Element {
  if (isLoading) {
    return (
      <p
        className="rounded-[9px] bg-[#f7fafc] px-4 py-8 text-center text-[11px] text-muted"
        role="status"
      >
        Memuat pilihan mahasiswa...
      </p>
    );
  }

  if (loadError) {
    return (
      <div
        className="rounded-[9px] border border-danger/25 bg-danger-soft px-4 py-6 text-center"
        role="alert"
      >
        <p className="text-[11px] text-danger">{loadError}</p>
        <button className={`${classDangerSmallButton} mt-3`} onClick={onRetry} type="button">
          Coba lagi
        </button>
      </div>
    );
  }

  if (!eligiblePage?.items.length) {
    return (
      <p className="rounded-[9px] bg-[#f7fafc] px-4 py-8 text-center text-[11px] text-muted">
        Tidak ada mahasiswa yang sesuai dengan filter.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[9px] border border-line">
      <table className="w-full min-w-[38rem] border-collapse text-left">
        <caption className="sr-only">Pilihan mahasiswa</caption>
        <thead>
          <tr>
            <th className={`${classTableHeadCell} w-12`} scope="col">
              <span className="sr-only">Pilih</span>
            </th>
            <th className={classTableHeadCell} scope="col">
              NIM
            </th>
            <th className={classTableHeadCell} scope="col">
              Nama mahasiswa
            </th>
            <th className={classTableHeadCell} scope="col">
              Prodi
            </th>
            <th className={classTableHeadCell} scope="col">
              Angkatan
            </th>
          </tr>
        </thead>
        <tbody>
          {eligiblePage.items.map((student) => {
            const enrolled = enrolledIds.has(student.id);

            return (
              <tr className={classTableRow} key={student.id}>
                <td className={classTableCell}>
                  <input
                    aria-label={`Pilih ${eligibleStudentLabel(student)}`}
                    checked={selectedIds.has(student.id)}
                    className="size-4 accent-navy"
                    disabled={enrolled || isSaving}
                    onChange={(event) => onToggle(student.id, event.currentTarget.checked)}
                    type="checkbox"
                  />
                </td>
                <td className={`${classTableCell} font-bold tabular-nums text-navy`}>
                  {student.nim}
                </td>
                <td className={`${classTableCell} whitespace-normal font-semibold`}>
                  {student.name}
                </td>
                <td className={`${classTableCell} whitespace-normal`}>
                  {programName(programs, student.programId)}
                </td>
                <td className={`${classTableCell} tabular-nums`}>{student.cohortYear}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
