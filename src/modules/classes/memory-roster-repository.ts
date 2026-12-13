import {
  activeRosterSchema,
  classRecordSchema,
  rosterMemberSchema,
  rosterSnapshotSchema,
} from "./schemas";
import { ClassesRepositoryError } from "./repository";
import type { ActiveRoster, ClassRecord, RosterSnapshot, TransactionToken, UUID } from "./types";
import type { MemoryRosterMembership } from "./memory-read-repository";

export type MemoryRosterStudent = {
  id: UUID;
  nim: string;
  name: string;
  programName?: string;
  cohortYear?: number;
  status?: "aktif" | "cuti" | "lulus" | "mengundurkan_diri";
};

export class MemoryRosterRepository {
  constructor(
    private readonly classes: Map<UUID, ClassRecord>,
    private readonly memberships: MemoryRosterMembership[],
    private readonly students: Map<UUID, MemoryRosterStudent>,
  ) {}

  listActiveRoster(classId: UUID): Promise<ActiveRoster> {
    return Promise.resolve(this.readActiveRoster(classId));
  }

  lockRosterForGradeWrite(classId: UUID, _transaction: TransactionToken): Promise<RosterSnapshot> {
    const roster = this.readActiveRoster(classId);

    return Promise.resolve(
      rosterSnapshotSchema.parse({
        rosterVersion: roster.rosterVersion,
        studentIds: roster.students.map((student) => student.studentId),
      }),
    );
  }

  addStudents(classId: UUID, studentIds: UUID[]): Promise<ActiveRoster> {
    const record = this.requireClass(classId);

    if (studentIds.length === 0 || new Set(studentIds).size !== studentIds.length) {
      throw new ClassesRepositoryError("VALIDATION_ERROR");
    }

    for (const studentId of studentIds) {
      if (!this.students.has(studentId)) throw new ClassesRepositoryError("NOT_FOUND");

      const existing = this.memberships.find(
        (membership) => membership.classId === classId && membership.studentId === studentId,
      );

      if (existing?.active) throw new ClassesRepositoryError("STUDENT_ALREADY_ENROLLED");
    }

    for (const studentId of studentIds) {
      const existing = this.memberships.find(
        (membership) => membership.classId === classId && membership.studentId === studentId,
      );

      if (existing) {
        existing.active = true;
      } else {
        this.memberships.push({ classId, studentId, active: true });
      }
    }

    this.bumpRosterVersion(record);

    return Promise.resolve(this.readActiveRoster(classId));
  }

  removeStudent(classId: UUID, studentId: UUID): Promise<ActiveRoster> {
    const record = this.requireClass(classId);

    const membership = this.memberships.find(
      (item) => item.classId === classId && item.studentId === studentId,
    );

    if (!membership) throw new ClassesRepositoryError("NOT_FOUND");

    if (!membership.active) throw new ClassesRepositoryError("INVALID_TRANSITION");

    membership.active = false;
    this.bumpRosterVersion(record);

    return Promise.resolve(this.readActiveRoster(classId));
  }

  private readActiveRoster(classId: UUID): ActiveRoster {
    const record = this.requireClass(classId);

    const students = this.memberships
      .filter((membership) => membership.classId === classId && membership.active)
      .map((membership) => {
        const student = this.students.get(membership.studentId);

        if (!student) throw new ClassesRepositoryError("INTERNAL_ERROR");

        return rosterMemberSchema.parse({
          studentId: student.id,
          nim: student.nim,
          name: student.name,
          programName: student.programName,
          cohortYear: student.cohortYear,
          status: student.status,
        });
      })
      .sort(
        (left, right) =>
          left.nim.localeCompare(right.nim) || left.studentId.localeCompare(right.studentId),
      );

    return activeRosterSchema.parse({
      classId,
      rosterVersion: record.rosterVersion,
      students,
    });
  }

  private requireClass(classId: UUID): ClassRecord {
    const record = this.classes.get(classId);

    if (!record) throw new ClassesRepositoryError("NOT_FOUND");

    return record;
  }

  private bumpRosterVersion(record: ClassRecord): void {
    this.classes.set(
      record.id,
      classRecordSchema.parse({
        ...record,
        rosterVersion: record.rosterVersion + 1,
        updatedAt: new Date().toISOString(),
      }),
    );
  }
}
