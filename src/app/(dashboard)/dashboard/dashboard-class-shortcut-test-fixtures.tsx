import { render } from "@testing-library/react";
import { vi } from "vitest";
import type { ClassPickerOptions } from "@/modules/classes";
import type { SemesterDto } from "@/modules/master-data";
import { DashboardClassShortcutCard } from "./dashboard-class-shortcut-card";
import type { ClassShortcutLoader } from "./dashboard-class-shortcut-types";

const timestamp = "2026-12-11T08:42:00.000Z";

export const semesters: SemesterDto[] = [
  {
    id: "20000000-0000-4000-8000-000000000002",
    startYear: 2027,
    endYear: 2028,
    term: "Ganjil",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "20000000-0000-4000-8000-000000000001",
    startYear: 2026,
    endYear: 2027,
    term: "Ganjil",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    startYear: 2025,
    endYear: 2026,
    term: "Genap",
    active: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

export const sameYearSemesters: SemesterDto[] = [
  {
    id: "20000000-0000-4000-8000-000000000011",
    startYear: 2026,
    endYear: 2027,
    term: "Genap",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "20000000-0000-4000-8000-000000000012",
    startYear: 2026,
    endYear: 2027,
    term: "Ganjil",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

export const activeSemesterId = semesters[0]?.id ?? "";

export const targetClass = {
  id: "40000000-0000-4000-8000-000000000031",
  name: "ZZZ - PICKER - TARGET",
  cohortYear: 2098,
  programId: "30000000-0000-4000-8000-000000000001",
  courseId: "30000000-0000-4000-8000-000000000002",
};

export const firstPageClasses = Array.from({ length: 25 }, (_, index) => ({
  id: `40000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  name: `S2 - PICKER - ${String(index + 1).padStart(2, "0")}`,
  cohortYear: 2026,
  programId: targetClass.programId,
  courseId: targetClass.courseId,
}));

export const pickerOptions: ClassPickerOptions = {
  classes: { items: firstPageClasses, total: 30 },
  programs: [
    { id: targetClass.programId, code: "S2-PICKER", name: "Magister Picker" },
    {
      id: "30000000-0000-4000-8000-000000000003",
      code: "PPDGS-PICKER",
      name: "PPDGS Picker",
    },
  ],
  courses: [{ id: targetClass.courseId, code: "PICK601", name: "Pemilihan Kelas" }],
};

export function successfulLoad(options: ClassPickerOptions = pickerOptions) {
  return vi.fn<ClassShortcutLoader>(async () => ({ ok: true, data: options }));
}

export function renderCard(
  load = successfulLoad(),
  semestersError: string | null = null,
  defaultSemesterId = activeSemesterId,
) {
  render(
    <DashboardClassShortcutCard
      defaultSemesterId={defaultSemesterId}
      load={load}
      navigate={vi.fn<(path: string) => void>()}
      semesters={semesters}
      semestersError={semestersError}
    />,
  );
}
