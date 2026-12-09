import Link from "next/link";
import type { ArchiveScope } from "@/modules/archive/client";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";

type ArchiveSummaryFiltersProps = {
  filters: ArchiveScope;
  semesters: SemesterDto[];
  programs: ProgramDto[];
};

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
    <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
      Filter semester
      <select
        className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base font-normal text-slate-900"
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
    </label>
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
    <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
      Filter Program Studi
      <select
        className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base font-normal text-slate-900"
        defaultValue={selectedProgramId}
        name="programId"
      >
        <option value="">Semua Program Studi</option>
        {isMissingSelection ? (
          <option value={selectedProgramId}>Program Studi tidak tersedia</option>
        ) : null}
        {programs.map((program) => (
          <option key={program.id} value={program.id}>
            {program.code} — {program.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ArchiveSummaryFilters({
  filters,
  semesters,
  programs,
}: ArchiveSummaryFiltersProps): React.JSX.Element {
  const selectedSemesterId = filters.semesterId ?? "";
  const selectedProgramId = filters.programId ?? "";
  const hasActiveFilters = selectedSemesterId.length > 0 || selectedProgramId.length > 0;

  return (
    <form
      action="/arsip/verifikasi"
      aria-label="Penyaring arsip"
      className="grid gap-4 border-b border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      key={`${selectedSemesterId}:${selectedProgramId}`}
      method="get"
    >
      <SemesterFilterSelect selectedSemesterId={selectedSemesterId} semesters={semesters} />
      <ProgramFilterSelect programs={programs} selectedProgramId={selectedProgramId} />

      <div className="flex flex-wrap items-center gap-2">
        <button
          className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          type="submit"
        >
          Terapkan filter
        </button>
        {hasActiveFilters ? (
          <Link
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
            href="/arsip/verifikasi"
          >
            Reset filter
          </Link>
        ) : null}
      </div>
    </form>
  );
}
