import { randomUUID } from "node:crypto";
import { masterDataMocks } from "./mocks";
import { dashboardCountsSchema } from "./dashboard-counts-schemas";
import { programDtoSchema, studentChangesSchema, studentDtoSchema } from "./schemas";
import { StudentRepositoryError } from "./student-repository";
import type {
  DashboardCounts,
  MasterFilters,
  Page,
  ProgramDto,
  StudentDto,
  UUID,
  UpdateInput,
} from "./types";
import type { ProgramInput, StudentInput } from "./schemas";

function matchesSearch(search: string | undefined, fields: string[]): boolean {
  const query = search?.trim().toLowerCase();

  if (!query) return true;

  return fields.some((field) => field.toLowerCase().includes(query));
}

function paginateItems<Item>(items: Item[], filters: MasterFilters = {}): Page<Item> {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 25;

  return {
    items: items.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total: items.length,
  };
}

function matchesProgramFilters(program: ProgramDto, filters: MasterFilters = {}): boolean {
  if (filters.level !== undefined && program.level !== filters.level) return false;

  return matchesSearch(filters.search, [program.code, program.name]);
}

function matchesStudentFilters(student: StudentDto, filters: MasterFilters = {}): boolean {
  if (filters.programId !== undefined && student.programId !== filters.programId) return false;

  if (filters.cohortYear !== undefined && student.cohortYear !== filters.cohortYear) return false;

  if (filters.status !== undefined && student.status !== filters.status) return false;

  return matchesSearch(filters.search, [student.nim, student.name]);
}

function mergeStudentPatch(current: StudentDto, changes: UpdateInput): StudentDto {
  const patch = studentChangesSchema.parse(changes);

  return studentDtoSchema.parse({
    ...current,
    nim: patch.nim ?? current.nim,
    name: patch.name ?? current.name,
    cohortYear: patch.cohortYear ?? current.cohortYear,
    programId: patch.programId ?? current.programId,
    status: patch.status ?? current.status,
    email: patch.email === undefined ? current.email : patch.email,
    phone: patch.phone === undefined ? current.phone : patch.phone,
    updatedAt: new Date().toISOString(),
  });
}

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

  listPrograms(filters?: MasterFilters): Page<ProgramDto> {
    const programs = [...this.programs.values()]
      .filter((program) => matchesProgramFilters(program, filters))
      .sort(
        (first, second) =>
          first.code.localeCompare(second.code) || first.id.localeCompare(second.id),
      );

    return paginateItems(programs, filters);
  }

  getStudent(id: UUID): StudentDto {
    return this.students.get(id) ?? studentDtoSchema.parse(masterDataMocks.student);
  }

  listStudents(filters?: MasterFilters): Page<StudentDto> {
    const students = [...this.students.values()]
      .filter((student) => matchesStudentFilters(student, filters))
      .sort(
        (first, second) => first.nim.localeCompare(second.nim) || first.id.localeCompare(second.id),
      );

    return paginateItems(students, filters);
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

    const updated = mergeStudentPatch(current, changes);

    const nimInUse = [...this.students.values()].some(
      (student) => student.id !== id && student.nim === updated.nim,
    );

    if (nimInUse) throw new StudentRepositoryError("CONFLICT");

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
