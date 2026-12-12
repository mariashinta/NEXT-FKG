import type { ClassPickerFilters, ClassPickerOptions } from "@/modules/classes";
import type { SemesterDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

export type ShortcutDestination = "dhk" | "dhu" | "nilai" | "arsip";

export type ClassShortcutDefinition = {
  key: ShortcutDestination;
  label: string;
};

export type ClassShortcutLoader = (
  filters: ClassPickerFilters,
) => Promise<Result<ClassPickerOptions>>;

export const classShortcutDefinitions: ClassShortcutDefinition[] = [
  { key: "dhk", label: "Daftar Hadir Kuliah (DHK)" },
  { key: "dhu", label: "Daftar Hadir Ujian dan Nilai (DHUN)" },
  { key: "nilai", label: "Input Nilai" },
  { key: "arsip", label: "Riwayat Arsip Kelas" },
];

const destinationTabs: Record<ShortcutDestination, string> = {
  dhk: "dhk",
  dhu: "dhu",
  nilai: "nilai",
  arsip: "arsip",
};

export function classShortcutPath(destination: ShortcutDestination, classId: string): string {
  return `/kelas/${classId}/${destinationTabs[destination]}`;
}

export function formatSemesterLabel(semester: SemesterDto): string {
  return `${semester.term} ${semester.startYear}/${semester.endYear}`;
}

export function latestActiveSemesterId(semesters: SemesterDto[]): string {
  const active = semesters
    .filter((semester) => semester.active)
    .sort(
      (left, right) =>
        right.startYear - left.startYear ||
        right.endYear - left.endYear ||
        (left.term === right.term ? 0 : left.term === "Ganjil" ? -1 : 1) ||
        left.id.localeCompare(right.id),
    );

  return active[0]?.id ?? "";
}
