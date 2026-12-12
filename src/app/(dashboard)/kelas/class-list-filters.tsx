import type { ProgramDto, SemesterDto } from "@/modules/master-data";
import { classControl, classSecondaryButton, classToolbar } from "./class-patterns";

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
    <form action="/kelas" aria-label="Penyaring kelas" className={classToolbar} method="get">
      <select
        aria-label="Filter semester"
        className={`${classControl} min-w-[10rem] flex-1`}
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
      <select
        aria-label="Filter Program Studi"
        className={`${classControl} min-w-[12rem] flex-1`}
        defaultValue={filters.programId ?? ""}
        name="programId"
      >
        <option value="">Semua program studi</option>
        {filters.programId && !programs.some(({ id }) => id === filters.programId) ? (
          <option value={filters.programId}>Program Studi tidak tersedia</option>
        ) : null}
        {programs.map((program) => (
          <option key={program.id} value={program.id}>
            {program.code} — {program.name}
          </option>
        ))}
      </select>
      <button
        className={`${classSecondaryButton} min-h-10 shrink-0 px-3 text-[10px]`}
        type="submit"
      >
        Terapkan filter
      </button>
    </form>
  );
}
