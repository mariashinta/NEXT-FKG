import type { SemesterDto } from "@/modules/master-data";

export function sortSemesters(semesters: SemesterDto[]): SemesterDto[] {
  return [...semesters].sort(
    (left, right) =>
      right.startYear - left.startYear ||
      (left.term === right.term ? 0 : left.term === "Ganjil" ? -1 : 1) ||
      left.id.localeCompare(right.id),
  );
}

export function semesterLabel(
  semester: Pick<SemesterDto, "startYear" | "endYear" | "term">,
): string {
  return `Semester ${semester.term} ${semester.startYear}/${semester.endYear}`;
}
