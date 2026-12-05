"use client";

import type { FormEvent } from "react";
import type { UUID } from "@/modules/classes";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import type { Page } from "@/modules/shared";
import type { ApiError } from "@/modules/shared";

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
        <h2 className="text-xl font-bold text-slate-950" id="enrollment-title">
          Tambah Peserta
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Saring mahasiswa berdasarkan Program Studi dan Tahun Angkatan.
        </p>
      </div>
      <button
        aria-label="Tutup Tambah Peserta"
        className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
        disabled={isSaving}
        onClick={onClose}
        type="button"
      >
        Tutup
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
      className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
      role="alert"
    >
      <p className="font-semibold">{error.message}</p>
      {error.code === "STUDENT_ALREADY_ENROLLED" ? (
        <button
          className="mt-2 font-semibold underline underline-offset-2"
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
      className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end"
      onSubmit={onApply}
    >
      <label
        className="grid gap-1 text-sm font-semibold text-slate-700"
        htmlFor="roster-program-filter"
      >
        Program Studi
        <select
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal"
          disabled={isDisabled}
          id="roster-program-filter"
          onChange={(event) => onProgramChange(event.currentTarget.value)}
          value={programId}
        >
          <option value="">Semua Program Studi</option>
          {programs.map((program) => (
            <option key={program.id} value={program.id}>
              {program.code} — {program.name}
            </option>
          ))}
        </select>
      </label>
      <label
        className="grid gap-1 text-sm font-semibold text-slate-700"
        htmlFor="roster-cohort-filter"
      >
        Tahun Angkatan
        <input
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal"
          disabled={isDisabled}
          id="roster-cohort-filter"
          min={1900}
          onChange={(event) => onCohortYearChange(event.currentTarget.value)}
          placeholder="Semua angkatan"
          type="number"
          value={cohortYear}
        />
      </label>
      <button
        className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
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
  selectedIds: Set<UUID>;
};

function eligibleStudentLabel(student: StudentDto): string {
  return `${student.nim} — ${student.name}`;
}

export function EligibleStudentResults({
  eligiblePage,
  enrolledIds,
  isLoading,
  isSaving,
  loadError,
  onRetry,
  onToggle,
  selectedIds,
}: EligibleResultsProps): React.JSX.Element {
  if (isLoading) {
    return (
      <p
        className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-600"
        role="status"
      >
        Memuat pilihan mahasiswa...
      </p>
    );
  }

  if (loadError) {
    return (
      <div
        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center"
        role="alert"
      >
        <p className="text-sm text-rose-800">{loadError}</p>
        <button
          className="mt-3 text-sm font-semibold text-rose-900 underline underline-offset-2"
          onClick={onRetry}
          type="button"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  if (!eligiblePage?.items.length) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
        Tidak ada mahasiswa yang sesuai dengan filter.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="w-12 px-4 py-3">
              <span className="sr-only">Pilih</span>
            </th>
            <th className="px-4 py-3">NIM</th>
            <th className="px-4 py-3">Nama</th>
            <th className="px-4 py-3">Tahun Angkatan</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {eligiblePage.items.map((student) => {
            const enrolled = enrolledIds.has(student.id);

            return (
              <tr className="text-slate-700" key={student.id}>
                <td className="px-4 py-3">
                  <input
                    aria-label={`Pilih ${eligibleStudentLabel(student)}`}
                    checked={selectedIds.has(student.id)}
                    disabled={enrolled || isSaving}
                    onChange={(event) => onToggle(student.id, event.currentTarget.checked)}
                    type="checkbox"
                  />
                </td>
                <td className="px-4 py-3 font-medium">{student.nim}</td>
                <td className="px-4 py-3">{student.name}</td>
                <td className="px-4 py-3">{student.cohortYear}</td>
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
      className="flex items-center justify-between text-sm"
    >
      <p className="text-slate-600">
        Halaman {page} dari {pageCount}
      </p>
      <div className="flex gap-2">
        <button
          className="rounded-lg border border-slate-300 px-3 py-2 font-semibold disabled:opacity-50"
          disabled={isLoading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          type="button"
        >
          Sebelumnya
        </button>
        <button
          className="rounded-lg border border-slate-300 px-3 py-2 font-semibold disabled:opacity-50"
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
