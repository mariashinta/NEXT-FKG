import type { LecturerDto } from "@/modules/master-data";

export function sortLecturers(lecturers: LecturerDto[]): LecturerDto[] {
  return [...lecturers].sort(
    (left, right) => left.nip.localeCompare(right.nip) || left.id.localeCompare(right.id),
  );
}

export function getDepartments(lecturers: LecturerDto[]): string[] {
  return [...new Set(lecturers.map(({ department }) => department))].sort((left, right) =>
    left.localeCompare(right),
  );
}
