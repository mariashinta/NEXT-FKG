import {
  courseDtoSchema,
  lecturerDtoSchema,
  programDtoSchema,
  semesterDtoSchema,
  studentDtoSchema,
} from "./schemas";
import type {
  ClassCreationOptions,
  DashboardCounts,
  ImportReport,
  LecturerDto,
  MasterDto,
  MasterEntity,
  ProgramDto,
  SemesterDto,
  StudentDto,
} from "./types";

const createdAt = "2026-11-22T02:00:00Z";

const program = programDtoSchema.parse({
  id: "68cc047d-0864-4207-a41b-1674139a1fac",
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
  createdAt,
  updatedAt: createdAt,
});

const semester = semesterDtoSchema.parse({
  id: "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0",
  startYear: 2026,
  endYear: 2027,
  term: "Ganjil",
  active: true,
  createdAt,
  updatedAt: createdAt,
});

const course = courseDtoSchema.parse({
  id: "aa344fb4-90e4-45c8-b458-70366c8e9182",
  code: "MIKG601",
  name: "Metodologi Penelitian",
  programId: program.id,
  createdAt,
  updatedAt: createdAt,
});

const student = studentDtoSchema.parse({
  id: "19840597-731b-4ed2-b025-34e449ae334a",
  nim: "042111001",
  name: "Sarah Amanda",
  cohortYear: 2026,
  programId: program.id,
  status: "aktif",
  email: null,
  phone: null,
  createdAt,
  updatedAt: createdAt,
});

const lecturer = lecturerDtoSchema.parse({
  id: "de8e6797-3427-4d0c-9880-fbccf34d1178",
  nip: "197406121999031001",
  name: "Dr. Siti Rahmawati",
  department: "Konservasi Gigi",
  active: true,
  createdAt,
  updatedAt: createdAt,
});

export const masterDataMocks: Record<MasterEntity, MasterDto> = {
  program,
  semester,
  course,
  student,
  lecturer,
};

export function mockProgram(): ProgramDto {
  return programDtoSchema.parse(program);
}

export function mockSemester(): SemesterDto {
  return semesterDtoSchema.parse(semester);
}

export function mockStudent(): StudentDto {
  return studentDtoSchema.parse(student);
}

export function mockLecturer(): LecturerDto {
  return lecturerDtoSchema.parse(lecturer);
}

export function mockClassCreationOptions(): ClassCreationOptions {
  return { semesters: [], programs: [], courses: [] };
}

export function mockDashboardCounts(): DashboardCounts {
  return { programCount: 0, activeStudentCount: 0 };
}

export function mockImportReport(): ImportReport {
  return { inserted: 0, failed: 0, issues: [] };
}
