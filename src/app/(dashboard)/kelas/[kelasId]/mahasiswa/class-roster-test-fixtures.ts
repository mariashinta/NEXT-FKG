import { classContextMock } from "@/modules/classes";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import type { Page } from "@/modules/shared";

export const timestamp = "2026-12-01T02:00:00Z";

export const eligibleStudent: StudentDto = {
  id: "22222222-2222-4222-8222-222222222222",
  nim: "042111002",
  name: "Rani Putri",
  cohortYear: classContextMock.cohortYear,
  programId: classContextMock.program.id,
  status: "aktif",
  email: null,
  phone: null,
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const program: ProgramDto = {
  id: classContextMock.program.id,
  code: classContextMock.program.code,
  name: classContextMock.program.name,
  level: classContextMock.program.level,
  defaultCapacity: 30,
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const eligiblePage: Page<StudentDto> = {
  items: [eligibleStudent],
  page: 1,
  limit: 25,
  total: 1,
};
