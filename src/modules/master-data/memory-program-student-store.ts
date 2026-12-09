import { randomUUID } from "node:crypto";
import { masterDataMocks } from "./mocks";
import { dashboardCountsSchema } from "./dashboard-counts-schemas";
import { programDtoSchema, studentDtoSchema } from "./schemas";
import type { DashboardCounts, ProgramDto, StudentDto, UUID, UpdateInput } from "./types";
import type { ProgramInput } from "./schemas";
import type { StudentInput } from "./schemas";

function countActiveStudents(students: Iterable<StudentDto>): number {
  let activeCount = 0;

  for (const student of students) {
    if (student.status === "aktif") activeCount += 1;
  }

  return activeCount;
}

export class MemoryProgramStudentStore {
  private readonly programs = new Map<UUID, ProgramDto>();

  private readonly students = new Map<UUID, StudentDto>();

  constructor(programs: ProgramDto[] = [], students: StudentDto[] = []) {
    for (const program of programs) {
      const parsed = programDtoSchema.parse(program);
      this.programs.set(parsed.id, parsed);
    }

    for (const student of students) {
      const parsed = studentDtoSchema.parse(student);
      this.students.set(parsed.id, parsed);
    }
  }

  getProgram(id: UUID): ProgramDto {
    return this.programs.get(id) ?? programDtoSchema.parse(masterDataMocks.program);
  }

  getStudent(id: UUID): StudentDto {
    return this.students.get(id) ?? studentDtoSchema.parse(masterDataMocks.student);
  }

  createProgram(input: ProgramInput): ProgramDto {
    const timestamp = new Date().toISOString();

    const program = programDtoSchema.parse({
      id: randomUUID(),
      code: input.code,
      name: input.name,
      level: input.level,
      defaultCapacity: input.defaultCapacity,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    this.programs.set(program.id, program);

    return program;
  }

  createStudent(input: StudentInput): StudentDto {
    const timestamp = new Date().toISOString();

    const student = studentDtoSchema.parse({
      id: randomUUID(),
      nim: input.nim,
      name: input.name,
      cohortYear: input.cohortYear,
      programId: input.programId,
      status: input.status ?? "aktif",
      email: input.email ?? null,
      phone: input.phone ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    this.students.set(student.id, student);

    return student;
  }

  updateStudent(id: UUID, changes: UpdateInput): StudentDto {
    const current = this.students.get(id);

    if (!current) return studentDtoSchema.parse(masterDataMocks.student);

    const status = "status" in changes && changes.status ? changes.status : current.status;

    const updated = studentDtoSchema.parse({
      ...current,
      status,
      updatedAt: new Date().toISOString(),
    });

    this.students.set(id, updated);

    return updated;
  }

  removeProgram(id: UUID): void {
    this.programs.delete(id);
  }

  removeStudent(id: UUID): void {
    this.students.delete(id);
  }

  dashboardCounts(): DashboardCounts {
    return dashboardCountsSchema.parse({
      programCount: this.programs.size,
      activeStudentCount: countActiveStudents(this.students.values()),
    });
  }
}
