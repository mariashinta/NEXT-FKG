"use client";

import type { FormEvent } from "react";
import type { ProgramDto } from "@/modules/master-data";
import type { ApiError } from "@/modules/shared";
import { classControl, classSecondaryButton } from "../../class-patterns";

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
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f2f5f7] text-lg text-muted transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-wait disabled:opacity-60"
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
          className="mt-2 rounded font-bold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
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
  onSearchChange: (value: string) => void;
  programId: string;
  programs: ProgramDto[];
  search: string;
};

export function EnrollmentFilterForm({
  cohortYear,
  isDisabled,
  onApply,
  onCohortYearChange,
  onProgramChange,
  onSearchChange,
  programId,
  programs,
  search,
}: FilterFormProps): React.JSX.Element {
  return (
    <form
      aria-label="Penyaring mahasiswa"
      className="flex flex-wrap items-center gap-2"
      onSubmit={onApply}
    >
      <input
        aria-label="Cari mahasiswa"
        autoComplete="off"
        className={`${classControl} min-w-[12rem] flex-1`}
        disabled={isDisabled}
        maxLength={255}
        onChange={(event) => onSearchChange(event.currentTarget.value)}
        placeholder="Cari mahasiswa..."
        type="search"
        value={search}
      />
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
