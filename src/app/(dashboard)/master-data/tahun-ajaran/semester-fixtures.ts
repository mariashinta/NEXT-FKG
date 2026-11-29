import type { SemesterDto } from "@/modules/master-data";

const createdAt = "2026-11-22T02:00:00Z";
const semesterWithClassReferenceId = "20000000-0000-4000-8000-000000000001";

export const semesterFixtures: SemesterDto[] = [
  {
    id: semesterWithClassReferenceId,
    startYear: 2026,
    endYear: 2027,
    term: "Ganjil",
    active: true,
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    startYear: 2026,
    endYear: 2027,
    term: "Genap",
    active: true,
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    startYear: 2025,
    endYear: 2026,
    term: "Ganjil",
    active: false,
    createdAt,
    updatedAt: createdAt,
  },
];

export const classSemesterIds = [semesterWithClassReferenceId];
