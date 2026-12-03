import { randomUUID } from "node:crypto";
import {
  activeRosterSchema,
  classContextSchema,
  classRecordSchema,
  rosterSnapshotSchema,
} from "./schemas";
import { classContextMock, classRecordMock } from "./mocks";
import { ClassesRepositoryError } from "./repository";
import { makeClassName } from "./class-name";
import { isCourseInProgram } from "./class-rules";
import { emptyPage } from "@/modules/shared";
import type { Page } from "@/modules/shared";
import type { CourseDto, ProgramDto, SemesterDto } from "@/modules/master-data";
import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassFilters,
  ClassInput,
  ClassRecord,
  ClassesRepository,
  RosterSnapshot,
  TransactionToken,
  UUID,
} from "./types";

type MemoryProgram = Pick<ProgramDto, "id" | "code" | "level">;

type MemorySemester = Pick<SemesterDto, "id" | "active">;

type MemoryCourse = Pick<CourseDto, "id" | "programId">;

export type MemoryClassesRepositorySeed = {
  programs?: MemoryProgram[];
  semesters?: MemorySemester[];
  courses?: MemoryCourse[];
  classes?: ClassRecord[];
};

const defaultProgram: MemoryProgram = {
  id: classRecordMock.programId,
  code: classContextMock.program.code,
  level: classContextMock.program.level,
};

const defaultSemester: MemorySemester = { id: classRecordMock.semesterId, active: true };

const defaultCourse: MemoryCourse = {
  id: classRecordMock.courseId,
  programId: classRecordMock.programId,
};

function toMap<T extends { id: UUID }>(records: T[]): Map<UUID, T> {
  return new Map(records.map((record) => [record.id, record]));
}

const emptyRoster: ActiveRoster = activeRosterSchema.parse({
  classId: classRecordMock.id,
  rosterVersion: 0,
  students: [],
});

export class MemoryClassesRepository implements ClassesRepository {
  private readonly programs: Map<UUID, MemoryProgram>;

  private readonly semesters: Map<UUID, MemorySemester>;

  private readonly courses: Map<UUID, MemoryCourse>;

  private readonly classes: Map<UUID, ClassRecord>;

  constructor(seed: MemoryClassesRepositorySeed = {}) {
    this.programs = toMap(seed.programs ?? [defaultProgram]);
    this.semesters = toMap(seed.semesters ?? [defaultSemester]);
    this.courses = toMap(seed.courses ?? [defaultCourse]);
    this.classes = toMap((seed.classes ?? []).map((record) => classRecordSchema.parse(record)));
  }

  async createClass(_actorId: UUID, input: ClassInput): Promise<ClassRecord> {
    const semester = this.semesters.get(input.semesterId);

    if (!semester) throw new ClassesRepositoryError("NOT_FOUND");

    if (!semester.active) throw new ClassesRepositoryError("SEMESTER_INACTIVE");

    const program = this.requireProgramAndCourse(input.programId, input.courseId);
    const now = new Date().toISOString();

    const record = classRecordSchema.parse({
      id: randomUUID(),
      semesterId: input.semesterId,
      programId: input.programId,
      courseId: input.courseId,
      cohortYear: input.cohortYear,
      name: makeClassName(program, input.cohortYear),
      rosterVersion: 0,
      createdAt: now,
      updatedAt: now,
    });

    this.classes.set(record.id, record);

    return record;
  }

  async updateClassInfo(
    _actorId: UUID,
    classId: UUID,
    changes: ClassChanges,
  ): Promise<ClassRecord> {
    const existing = this.classes.get(classId);

    if (!existing) throw new ClassesRepositoryError("NOT_FOUND");

    const programId = changes.programId ?? existing.programId;
    const courseId = changes.courseId ?? existing.courseId;
    const cohortYear = changes.cohortYear ?? existing.cohortYear;

    const program = this.requireProgramAndCourse(programId, courseId);

    const shouldRecalculateName =
      changes.programId !== undefined || changes.cohortYear !== undefined;

    const updated = classRecordSchema.parse({
      ...existing,
      programId,
      courseId,
      cohortYear,
      name: shouldRecalculateName ? makeClassName(program, cohortYear) : existing.name,
      updatedAt: new Date().toISOString(),
    });

    this.classes.set(classId, updated);

    return updated;
  }

  private requireProgramAndCourse(programId: UUID, courseId: UUID): MemoryProgram {
    const program = this.programs.get(programId);

    if (!program) throw new ClassesRepositoryError("NOT_FOUND");

    const course = this.courses.get(courseId);

    if (!course) throw new ClassesRepositoryError("NOT_FOUND");

    if (!isCourseInProgram(programId, course.programId)) {
      throw new ClassesRepositoryError("VALIDATION_ERROR", {
        field: "courseId",
        message: "Mata Kuliah harus berasal dari Program Studi yang dipilih.",
      });
    }

    return program;
  }

  listClasses(_filters?: ClassFilters): Page<ClassContext> {
    return emptyPage<ClassContext>();
  }

  getClassContext(_classId: UUID): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  listActiveRoster(_classId: UUID): ActiveRoster {
    return activeRosterSchema.parse(emptyRoster);
  }

  lockRosterForGradeWrite(_classId: UUID, _tx: TransactionToken): RosterSnapshot {
    return rosterSnapshotSchema.parse({ rosterVersion: 0, studentIds: [] });
  }

  addStudents(_classId: UUID, _studentIds: UUID[]): ActiveRoster {
    return activeRosterSchema.parse(emptyRoster);
  }

  removeStudent(_classId: UUID, _studentId: UUID): ActiveRoster {
    return activeRosterSchema.parse(emptyRoster);
  }

  setPjmk(_classId: UUID, _lecturerId: UUID): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  addLecturers(_classId: UUID, _lecturerIds: UUID[]): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  removeAssignment(_classId: UUID, _assignmentId: UUID): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  countClassesInActiveSemesters(): number {
    return 0;
  }
}
