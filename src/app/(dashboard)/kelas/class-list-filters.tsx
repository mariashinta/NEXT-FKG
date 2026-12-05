import type { ProgramDto, SemesterDto } from "@/modules/master-data";

export type ClassListFilters = {
  semesterId?: string;
  programId?: string;
};

type ClassFiltersFormProps = {
  filters: ClassListFilters;
  semesters: SemesterDto[];
  programs: ProgramDto[];
};

export function ClassFiltersForm({
  filters,
  semesters,
  programs,
}: ClassFiltersFormProps): React.JSX.Element {
  return (
    <form
      action="/kelas"
      aria-label="Penyaring kelas"
      className="grid gap-4 border-b border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      method="get"
    >
      <label className="grid gap-2 text-sm font-medium text-slate-700">
        Filter semester
        <select
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal text-slate-900"
          defaultValue={filters.semesterId ?? ""}
          name="semesterId"
        >
          <option value="">Semua semester</option>
          {filters.semesterId && !semesters.some(({ id }) => id === filters.semesterId) ? (
            <option value={filters.semesterId}>Semester tidak tersedia</option>
          ) : null}
          {semesters.map((semester) => (
            <option key={semester.id} value={semester.id}>
              {semester.term} {semester.startYear}/{semester.endYear}
              {semester.active ? "" : " (nonaktif)"}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium text-slate-700">
        Filter Program Studi
        <select
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal text-slate-900"
          defaultValue={filters.programId ?? ""}
          name="programId"
        >
          <option value="">Semua Program Studi</option>
          {filters.programId && !programs.some(({ id }) => id === filters.programId) ? (
            <option value={filters.programId}>Program Studi tidak tersedia</option>
          ) : null}
          {programs.map((program) => (
            <option key={program.id} value={program.id}>
              {program.code} — {program.name}
            </option>
          ))}
        </select>
      </label>
      <button
        className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
        type="submit"
      >
        Terapkan filter
      </button>
    </form>
  );
}
