import type { CourseDto, ProgramDto, UUID } from "@/modules/master-data";

const timestamp = "2026-11-22T02:00:00Z";

export const mataKuliahPrograms: ProgramDto[] = [
  {
    id: "68cc047d-0864-4207-a41b-1674139a1fac",
    code: "S2-MIKG",
    name: "Magister Ilmu Kedokteran Gigi",
    level: "S2",
    defaultCapacity: 30,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "1a0a119f-12d4-4a17-9d8a-5c6600e3f4a0",
    code: "S3-DIKG",
    name: "Doktor Ilmu Kedokteran Gigi",
    level: "S3",
    defaultCapacity: 12,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

export const mataKuliahFixtures: CourseDto[] = [
  {
    id: "aa344fb4-90e4-45c8-b458-70366c8e9182",
    code: "MIKG601",
    name: "Metodologi Penelitian",
    programId: mataKuliahPrograms[0].id,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "de8e6797-3427-4d0c-9880-fbccf34d1178",
    code: "DIKG701",
    name: "Filsafat Ilmu",
    programId: mataKuliahPrograms[1].id,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

export const mataKuliahFixtureReferences: UUID[] = [mataKuliahFixtures[0].id];
