"use client";

import type { FormEvent } from "react";
import type { UUID } from "@/modules/classes";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import type { Page } from "@/modules/shared";
import type { ApiError } from "@/modules/shared";
import {
  classControl,
  classDangerSmallButton,
  classSecondaryButton,
  classTableHeadCell,
  classTableRow,
  classTableCell,
} from "../../class-patterns";

type SaveErrorProps = {
  error: ApiError | null;
  onStaleRoster: () => void;
};

export function EnrollmentDialogHeader({
  isSaving,
  onClose,
}: {
  isSaving: boolean;
  onClose: () => void;
}): React.JSX.Element {
  return (
    <header className="flex items-start justify-between gap-4">
      <div>
        <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
          Peserta kelas
        </p>
        <h2
          className="mt-1.5 font-heading text-[18px] font-extrabold tracking-[-0.4px] text-ink"
          id="enrollment-title"
        >
          Pilih mahasiswa
        </h2>
      </div>
      <button
        aria-label="Tutup dialog"
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f2f5f7] text-lg text-muted transition hover:text-ink disabled:cursor-wait disabled:opacity-60"
        disabled={isSaving}
        onClick={onClose}
        type="button"
      >
        ×
      </button>
    </header>
  );
}

export function EnrollmentSaveError({
  error,
  onStaleRoster,
}: SaveErrorProps): React.JSX.Element | null {
  if (!error) return null;

  return (
    <div
      className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] leading-[1.5] text-danger"
      role="alert"
    >
      <p className="font-bold">{error.message}</p>
      {error.code === "STUDENT_ALREADY_ENROLLED" ? (
        <button
          className="mt-2 font-bold underline underline-offset-2"
          onClick={onStaleRoster}
          type="button"
        >
          Muat ulang roster
        </button>
      ) : null}
    </div>
  );
}

type FilterFormProps = {
  cohortYear: string;
  isDisabled: boolean;
  onApply: (event: FormEvent<HTMLFormElement>) => void;
  onCohortYearChange: (value: string) => void;
  onProgramChange: (value: string) => void;
  programId: string;
  programs: ProgramDto[];
};

export function EnrollmentFilterForm({
  cohortYear,
  isDisabled,
  onApply,
  onCohortYearChange,
  onProgramChange,
  programId,
  programs,
}: FilterFormProps): React.JSX.Element {
  return (
    <form
      aria-label="Penyaring mahasiswa"
      className="flex flex-wrap items-center gap-2"
      onSubmit={onApply}
    >
      <select
        aria-label="Program Studi"
        className={`${classControl} min-w-[11rem] flex-1`}
        disabled={isDisabled}
        onChange={(event) => onProgramChange(event.currentTarget.value)}
        value={programId}
      >
        <option value="">Semua program studi</option>
        {programs.map((program) => (
          <option key={program.id} value={program.id}>
            {program.name}
          </option>
        ))}
      </select>
      <input
        aria-label="Tahun Angkatan"
        className={`${classControl} w-[9rem]`}
        disabled={isDisabled}
        max={9999}
        min={1900}
        onChange={(event) => onCohortYearChange(event.currentTarget.value)}
        placeholder="Semua angkatan"
        type="number"
        value={cohortYear}
      />
      <button
        className={`${classSecondaryButton} min-h-10 px-3 text-[10px]`}
        disabled={isDisabled}
        type="submit"
      >
        Terapkan filter
      </button>
    </form>
  );
}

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

type PaginationProps = {
  isLoading: boolean;
  onPageChange: (page: number) => void;
  page: number;
  pageCount: number;
};

export function StudentResultsPagination({
  isLoading,
  onPageChange,
  page,
  pageCount,
}: PaginationProps): React.JSX.Element {
  return (
    <nav
      aria-label="Halaman pilihan mahasiswa"
      className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted"
    >
      <p>
        Halaman {page} dari {pageCount}
      </p>
      <div className="flex gap-2">
        <button
          className={`${classSecondaryButton} min-h-8 px-2 text-[10px]`}
          disabled={isLoading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          type="button"
        >
          Sebelumnya
        </button>
        <button
          className={`${classSecondaryButton} min-h-8 px-2 text-[10px]`}
          disabled={isLoading || page >= pageCount}
          onClick={() => onPageChange(page + 1)}
          type="button"
        >
          Selanjutnya
        </button>
      </div>
    </nav>
  );
}
