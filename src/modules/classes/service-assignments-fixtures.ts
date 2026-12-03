import { createIdentityService, MemoryIdentityRepository } from "@/modules/identity";
import { createClassesService } from "./service";
import { MemoryClassesRepository } from "./memory-repository";
import type { ClassInput } from "./types";

const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const otherProgramId = "b4ab0a6d-e996-4f50-8751-ff7af0a8df02";
const semesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
const courseId = "aa344fb4-90e4-45c8-b458-70366c8e9182";

export const firstLecturerId = "dd82b57d-57bc-40ec-b7e0-a440aa40cb50";
export const secondLecturerId = "0da8dca8-7dd1-4430-b3e8-a074d071debf";
export const thirdLecturerId = "0c2d83a9-f170-4a5f-9c77-456cc2c10d45";
export const inactiveLecturerId = "b984afc8-2586-4080-bd84-4fa3ec42c86f";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) throw new Error("Administrator fixture must be available.");

export const administrator = actorResult.data;

const lecturerFixtures = [
  {
    id: firstLecturerId,
    nip: "19800001",
    name: "Dosen Satu",
    department: "Konservasi",
    active: true,
  },
  {
    id: secondLecturerId,
    nip: "19800002",
    name: "Dosen Dua",
    department: "Konservasi",
    active: true,
  },
  {
    id: thirdLecturerId,
    nip: "19800003",
    name: "Dosen Tiga",
    department: "Prostodonsia",
    active: true,
  },
  {
    id: inactiveLecturerId,
    nip: "19800004",
    name: "Dosen Nonaktif",
    department: "Konservasi",
    active: false,
  },
];

export const validAssignmentClassInput: ClassInput = {
  semesterId,
  programId,
  courseId,
  cohortYear: 2026,
};

export function createAssignmentService() {
  return createClassesService(
    new MemoryClassesRepository({
      programs: [
        {
          id: programId,
          code: "S2-MIKG",
          level: "S2",
          name: "Magister Ilmu Kedokteran Gigi",
        },
        {
          id: otherProgramId,
          code: "PPDGS-KONS",
          level: "PPDGS",
          name: "Konservasi Gigi",
        },
      ],
      semesters: [
        {
          id: semesterId,
          active: true,
          startYear: 2026,
          endYear: 2027,
          term: "Ganjil",
        },
      ],
      courses: [
        {
          id: courseId,
          programId,
          code: "MIKG601",
          name: "Metodologi Penelitian",
        },
      ],
      lecturers: lecturerFixtures,
    }),
  );
}
