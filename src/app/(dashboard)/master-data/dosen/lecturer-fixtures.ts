import type { LecturerDto } from "@/modules/master-data";

const timestamp = "2026-11-22T02:00:00Z";

export const assignedLecturerIds = new Set(["20000000-0000-4000-8000-000000000001"]);

export const lecturerFixtures: LecturerDto[] = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    nip: "197808122003121002",
    name: "drg. Maya Putri, Sp.KG",
    department: "Periodonsia",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    nip: "197905122006042003",
    name: "drg. R. Aditya, Sp.KG",
    department: "Konservasi Gigi",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    nip: "198406152010012004",
    name: "drg. Sinta Maharani, M.Kes",
    department: "Biologi Oral",
    active: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];
