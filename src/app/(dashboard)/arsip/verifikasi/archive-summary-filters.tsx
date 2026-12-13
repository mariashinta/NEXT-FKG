import { Search } from "lucide-react";
import Link from "next/link";
import type { ArchiveSummaryFilters } from "@/modules/archive/client";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";
import {
  archiveControl,
  archivePrimaryButton,
  archiveSearchField,
  archiveSearchInput,
  archiveSecondaryButton,
  archiveToolbar,
} from "../archive-patterns";

type ArchiveSummaryFiltersProps = {
  filters: ArchiveSummaryFilters;
  semesters: SemesterDto[];
  programs: ProgramDto[];
};

const generalStatusOptions = [
  { value: "complete", label: "Lengkap" },
  { value: "incomplete", label: "Belum lengkap" },
  { value: "uploaded", label: "Minimal satu berkas terunggah" },
] as const;

const dhkStatusOptions = [
  { value: "dhk-uploaded", label: "DHK sudah unggah" },
  { value: "dhk-pending", label: "DHK menunggu" },
] as const;

const dhunStatusOptions = [
  { value: "dhun-uploaded", label: "DHUN sudah unggah" },
  { value: "dhun-pending", label: "DHUN menunggu" },
] as const;

const allStatusOptions = [...generalStatusOptions, ...dhkStatusOptions, ...dhunStatusOptions];

function statusLabel(value: string): string | null {
  return allStatusOptions.find((option) => option.value === value)?.label ?? null;
}

function SemesterFilterSelect({
  selectedSemesterId,
  semesters,
}: {
  selectedSemesterId: string;
  semesters: SemesterDto[];
}): React.JSX.Element {
  const isMissingSelection =
    selectedSemesterId.length > 0 && !semesters.some(({ id }) => id === selectedSemesterId);

  return (
    <select
      aria-label="Filter semester"
      className={archiveControl}
      defaultValue={selectedSemesterId}
      name="semesterId"
    >
      <option value="">Semua semester</option>
      {isMissingSelection ? (
        <option value={selectedSemesterId}>Semester tidak tersedia</option>
      ) : null}
      {semesters.map((semester) => (
        <option key={semester.id} value={semester.id}>
          {semester.term} {semester.startYear}/{semester.endYear}
          {semester.active ? "" : " (nonaktif)"}
        </option>
      ))}
    </select>
  );
}

function ProgramFilterSelect({
  selectedProgramId,
  programs,
}: {
  selectedProgramId: string;
  programs: ProgramDto[];
}): React.JSX.Element {
  const isMissingSelection =
    selectedProgramId.length > 0 && !programs.some(({ id }) => id === selectedProgramId);

  return (
    <select
      aria-label="Filter Program Studi"
      className={archiveControl}
      defaultValue={selectedProgramId}
      name="programId"
    >
      <option value="">Semua program studi</option>
      {isMissingSelection ? (
        <option value={selectedProgramId}>Program Studi tidak tersedia</option>
      ) : null}
      {programs.map((program) => (
        <option key={program.id} value={program.id}>
          {program.code} — {program.name}
        </option>
      ))}
    </select>
  );
}

function StatusFilterSelect({ selectedStatus }: { selectedStatus: string }): React.JSX.Element {
  return (
    <select
      aria-label="Filter status arsip"
      className={archiveControl}
      defaultValue={selectedStatus}
      name="status"
    >
      <option value="">Semua status</option>
      {generalStatusOptions.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
      <optgroup label="DHK">
        {dhkStatusOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </optgroup>
      <optgroup label="DHUN">
        {dhunStatusOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function resetHref(filters: ArchiveSummaryFilters): string {
  const params = new URLSearchParams();

  if (filters.semesterId) params.set("semesterId", filters.semesterId);

  if (filters.programId) params.set("programId", filters.programId);

  const query = params.toString();

  return query.length > 0 ? `/arsip/verifikasi?${query}` : "/arsip/verifikasi";
}

function ArchiveFilterActions({
  filters,
  selectedProgramId,
  selectedSearch,
  selectedSemesterId,
  selectedStatus,
}: {
  filters: ArchiveSummaryFilters;
  selectedProgramId: string;
  selectedSearch: string;
  selectedSemesterId: string;
  selectedStatus: string;
}): React.JSX.Element | null {
  const hasViewFilters = selectedSearch.length > 0 || selectedStatus.length > 0;

  const hasAnyFilter =
    hasViewFilters || selectedSemesterId.length > 0 || selectedProgramId.length > 0;

  const activeStatusLabel = statusLabel(selectedStatus);

  if (!hasAnyFilter) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Link
        className={archiveSecondaryButton}
        href={hasViewFilters ? resetHref(filters) : "/arsip/verifikasi"}
      >
        {hasViewFilters ? "Hapus pencarian dan status" : "Reset filter"}
      </Link>
      {activeStatusLabel ? (
        <span className="text-[10px] text-muted">Status terpilih: {activeStatusLabel}</span>
      ) : null}
    </div>
  );
}

export function ArchiveSummaryFilters({
  filters,
  semesters,
  programs,
}: ArchiveSummaryFiltersProps): React.JSX.Element {
  const selectedSemesterId = filters.semesterId ?? "";
  const selectedProgramId = filters.programId ?? "";
  const selectedSearch = filters.search ?? "";
  const selectedStatus = filters.status ?? "";

  return (
    <form
      action="/arsip/verifikasi"
      aria-label="Penyaring arsip"
      className="border-b border-line px-3.5 py-3"
      key={`${selectedSemesterId}:${selectedProgramId}:${selectedSearch}:${selectedStatus}`}
      method="get"
    >
      <div className={archiveToolbar}>
        <label className={archiveSearchField}>
          <span className="sr-only">Cari kelas atau mata kuliah</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-[#9aa7b4]"
            size={15}
          />
          <input
            autoComplete="off"
            className={archiveSearchInput}
            defaultValue={selectedSearch}
            maxLength={120}
            name="search"
            placeholder="Cari kelas atau mata kuliah"
            type="search"
          />
        </label>
        <SemesterFilterSelect selectedSemesterId={selectedSemesterId} semesters={semesters} />
        <ProgramFilterSelect programs={programs} selectedProgramId={selectedProgramId} />
        <StatusFilterSelect selectedStatus={selectedStatus} />
        <button className={`${archivePrimaryButton} max-[450px]:w-full`} type="submit">
          Terapkan filter
        </button>
      </div>
      <ArchiveFilterActions
        filters={filters}
        selectedProgramId={selectedProgramId}
        selectedSearch={selectedSearch}
        selectedSemesterId={selectedSemesterId}
        selectedStatus={selectedStatus}
      />
    </form>
  );
}
