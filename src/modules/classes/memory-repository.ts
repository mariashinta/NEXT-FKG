import { randomUUID } from "node:crypto";
import { classRecordSchema } from "./schemas";
import { classContextMock, classRecordMock } from "./mocks";
import { ClassesRepositoryError } from "./repository";
import { makeClassName } from "./class-name";
import { isCourseInProgram } from "./class-rules";
import { MemoryClassReadModel } from "./memory-read-repository";
import type {
  MemoryAssignment,
  MemoryCourse,
  MemoryLecturer,
  MemoryProgram,
  MemoryRosterMembership,
  MemorySemester,
} from "./memory-read-repository";
import type { Page } from "@/modules/shared";
import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassFilterData,
  ClassInput,
  ClassRecord,
  RosterSnapshot,
  TransactionToken,
  UUID,
} from "./types";
import type { ClassesRepository } from "./repository";
import { MemoryRosterRepository } from "./memory-roster-repository";
import type { MemoryRosterStudent } from "./memory-roster-repository";

export type MemoryClassesRepositorySeed = {
  programs?: MemoryProgram[];
  semesters?: MemorySemester[];
  courses?: MemoryCourse[];
  classes?: ClassRecord[];
  assignments?: MemoryAssignment[];
  lecturers?: MemoryLecturer[];
  rosterMemberships?: MemoryRosterMembership[];
  students?: MemoryRosterStudent[];
};

const defaultProgram: MemoryProgram = {
  id: classRecordMock.programId,
  code: classContextMock.program.code,
  name: classContextMock.program.name,
  level: classContextMock.program.level,
};

const defaultSemester: MemorySemester = {
  id: classRecordMock.semesterId,
  startYear: classContextMock.semester.startYear,
  endYear: classContextMock.semester.endYear,
  term: classContextMock.semester.term,
  active: true,
};

const defaultCourse: MemoryCourse = {
  id: classRecordMock.courseId,
  programId: classRecordMock.programId,
  code: classContextMock.course.code,
  name: classContextMock.course.name,
};

function toMap<T extends { id: UUID }>(records: T[]): Map<UUID, T> {
  return new Map(records.map((record) => [record.id, record]));
}

export class MemoryClassesRepository implements ClassesRepository {
  private readonly programs: Map<UUID, MemoryProgram>;

  private readonly semesters: Map<UUID, MemorySemester>;

  private readonly courses: Map<UUID, MemoryCourse>;

  private readonly classes: Map<UUID, ClassRecord>;

  private readonly lecturers: Map<UUID, MemoryLecturer>;

  private readonly assignments: MemoryAssignment[];

  private readonly rosterMemberships: MemoryRosterMembership[];

  private readonly readModel: MemoryClassReadModel;

  private readonly rosterRepository: MemoryRosterRepository;

  constructor(seed: MemoryClassesRepositorySeed = {}) {
    this.programs = toMap(seed.programs ?? [defaultProgram]);
    this.semesters = toMap(seed.semesters ?? [defaultSemester]);
    this.courses = toMap(seed.courses ?? [defaultCourse]);
    this.classes = toMap((seed.classes ?? []).map((record) => classRecordSchema.parse(record)));
    this.lecturers = toMap(seed.lecturers ?? []);
    this.assignments = seed.assignments ?? [];
    this.rosterMemberships = seed.rosterMemberships ?? [];
    this.rosterRepository = new MemoryRosterRepository(
      this.classes,
      this.rosterMemberships,
      toMap(seed.students ?? []),
    );
    this.readModel = new MemoryClassReadModel({
      programs: this.programs,
      semesters: this.semesters,
      courses: this.courses,
      classes: this.classes,
      assignments: this.assignments,
      rosterMemberships: this.rosterMemberships,
    });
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

  async listClasses(_actorId: UUID, filters: ClassFilterData): Promise<Page<ClassContext>> {
    return this.readModel.listClasses(filters);
  }

  async getClassContext(_actorId: UUID, classId: UUID): Promise<ClassContext> {
    return this.readModel.getClassContext(classId);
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

  async listActiveRoster(_actorId: UUID, classId: UUID): Promise<ActiveRoster> {
    return this.rosterRepository.listActiveRoster(classId);
  }

  async lockRosterForGradeWrite(
    _actorId: UUID,
    classId: UUID,
    _tx: TransactionToken,
  ): Promise<RosterSnapshot> {
    return this.rosterRepository.lockRosterForGradeWrite(classId, _tx);
  }

  async addStudents(_actorId: UUID, classId: UUID, studentIds: UUID[]): Promise<ActiveRoster> {
    return this.rosterRepository.addStudents(classId, studentIds);
  }

  async removeStudent(_actorId: UUID, classId: UUID, studentId: UUID): Promise<ActiveRoster> {
    return this.rosterRepository.removeStudent(classId, studentId);
  }

  async setPjmk(_actorId: UUID, classId: UUID, lecturerId: UUID): Promise<ClassContext> {
    this.requireClass(classId);
    const lecturer = this.requireActiveLecturer(lecturerId);
    const existing = this.assignments.find(
      (assignment) => assignment.classId === classId && assignment.role === "pjmk",
    );

    if (existing) {
      existing.lecturer = this.assignmentLecturer(lecturer);
    } else {
      this.assignments.push({
        classId,
        assignmentId: randomUUID(),
        role: "pjmk",
        lecturer: this.assignmentLecturer(lecturer),
      });
    }

    return this.readModel.getClassContext(classId);
  }

  async addLecturers(
    _actorId: UUID,
    classId: UUID,
    lecturerIds: UUID[],
  ): Promise<ClassContext> {
    this.requireClass(classId);

    if (lecturerIds.length === 0 || new Set(lecturerIds).size !== lecturerIds.length) {
      throw new ClassesRepositoryError("VALIDATION_ERROR", {
        field: "lecturerIds",
        message: "Pilih setiap dosen satu kali.",
      });
    }

    const selected = lecturerIds.map((lecturerId) => this.requireActiveLecturer(lecturerId));
    const existingIds = new Set(
      this.assignments
        .filter((assignment) => assignment.classId === classId && assignment.role === "pengampu")
        .map((assignment) => assignment.lecturer.id),
    );

    if (selected.some((lecturer) => existingIds.has(lecturer.id))) {
      throw new ClassesRepositoryError("CONFLICT");
    }

    for (const lecturer of selected) {
      this.assignments.push({
        classId,
        assignmentId: randomUUID(),
        role: "pengampu",
        lecturer: this.assignmentLecturer(lecturer),
      });
    }

    return this.readModel.getClassContext(classId);
  }

  async removeAssignment(
    _actorId: UUID,
    classId: UUID,
    assignmentId: UUID,
  ): Promise<ClassContext> {
    this.requireClass(classId);
    const assignmentIndex = this.assignments.findIndex(
      (assignment) => assignment.classId === classId && assignment.assignmentId === assignmentId,
    );

    if (assignmentIndex < 0) throw new ClassesRepositoryError("NOT_FOUND");

    const assignment = this.assignments[assignmentIndex];

    if (!assignment) throw new ClassesRepositoryError("NOT_FOUND");

    if (assignment.role !== "pengampu") {
      throw new ClassesRepositoryError("INVALID_TRANSITION", {
        field: "assignmentId",
        message: "Hapus hanya tersedia untuk Dosen Pengampu.",
      });
    }

    this.assignments.splice(assignmentIndex, 1);

    return this.readModel.getClassContext(classId);
  }

  private requireClass(classId: UUID): void {
    if (!this.classes.has(classId)) throw new ClassesRepositoryError("NOT_FOUND");
  }

  private requireActiveLecturer(lecturerId: UUID): MemoryLecturer {
    const lecturer = this.lecturers.get(lecturerId);

    if (!lecturer) throw new ClassesRepositoryError("NOT_FOUND");

    if (!lecturer.active) throw new ClassesRepositoryError("INVALID_TRANSITION");

    return lecturer;
  }

  private assignmentLecturer(lecturer: MemoryLecturer): MemoryAssignment["lecturer"] {
    return {
      id: lecturer.id,
      nip: lecturer.nip,
      name: lecturer.name,
      department: lecturer.department,
    };
  }

  countClassesInActiveSemesters(): number {
    return 0;
  }
}
