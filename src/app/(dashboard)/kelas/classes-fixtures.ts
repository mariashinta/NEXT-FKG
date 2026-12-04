import type {
  ClassCreationOptions,
  CourseDto,
  ProgramDto,
  SemesterDto,
} from "@/modules/master-data";

const timestamp = "2026-11-22T02:00:00Z";
const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const secondProgramId = "1a0a119f-12d4-4a17-9d8a-5c6600e3f4a0";

const program: ProgramDto = {
  id: programId,
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const semester: SemesterDto = {
  id: "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0",
  startYear: 2026,
  endYear: 2027,
  term: "Ganjil",
  active: true,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const course: CourseDto = {
  id: "aa344fb4-90e4-45c8-b458-70366c8e9182",
  code: "MIKG601",
  name: "Metodologi Penelitian",
  programId,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const secondProgram: ProgramDto = {
  id: secondProgramId,
  code: "S3-DIKG",
  name: "Doktor Ilmu Kedokteran Gigi",
  level: "S3",
  defaultCapacity: 20,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const secondCourse: CourseDto = {
  id: "de8e6797-3427-4d0c-9880-fbccf34d1178",
  code: "DIKG701",
  name: "Filsafat Ilmu",
  programId: secondProgramId,
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const classCreationOptionsFixture: ClassCreationOptions = {
  semesters: [semester],
  programs: [program, secondProgram],
  courses: [course, secondCourse],
};
