import type { ProgramDto } from "@/modules/master-data/types";

const createdAt = "2026-11-22T02:00:00Z";

export const programStudiFixtures: ProgramDto[] = [
  {
    id: "68cc047d-0864-4207-a41b-1674139a1fac",
    code: "PPDGS-KG",
    name: "Konservasi Gigi",
    level: "PPDGS",
    defaultCapacity: 18,
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "48e6c07a-c555-4f8e-8f02-250aca6264e4",
    code: "S2-IKG",
    name: "Ilmu Kedokteran Gigi",
    level: "S2",
    defaultCapacity: 30,
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "1a0a119f-12d4-4a17-9d8a-5c6600e3f4a0",
    code: "S3-DIKG",
    name: "Doktor Ilmu Kedokteran Gigi",
    level: "S3",
    defaultCapacity: 12,
    createdAt,
    updatedAt: createdAt,
  },
];
