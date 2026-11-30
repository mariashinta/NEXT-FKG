import type { ProgramDto, StudentDto, UUID } from "@/modules/master-data";

const timestamp = "2026-11-22T02:00:00Z";

export const mahasiswaPrograms: ProgramDto[] = [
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

export const mahasiswaFixtures: StudentDto[] = [
  {
    id: "aa344fb4-90e4-45c8-b458-70366c8e9182",
    nim: "20230001",
    name: "Rani Putri",
    cohortYear: 2023,
    programId: mahasiswaPrograms[0].id,
    status: "aktif",
    email: null,
    phone: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "bb344fb4-90e4-45c8-b458-70366c8e9182",
    nim: "20240002",
    name: "Siti Aminah",
    cohortYear: 2024,
    programId: mahasiswaPrograms[1].id,
    status: "cuti",
    email: null,
    phone: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

export const mahasiswaReferencedStudentIds: UUID[] = [mahasiswaFixtures[0].id];
