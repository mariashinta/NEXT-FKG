import { gradeSheetSchema } from "./schemas";
import { GradesRepositoryError } from "./repository";
import type {
  GradeStatusInput,
  GradesRepository,
  PreparedGradeEdits,
  SavedGradeCount,
  SavedGradeStatus,
  StatusNilai,
  StoredGrade,
} from "./types";
import type { UUID } from "@/modules/master-data";
import type { RosterMember } from "@/modules/classes";

type MemoryGradesSeed = {
  classes?: { id: UUID; rosterVersion: number }[];
  roster?: { classId: UUID; active: boolean; student: RosterMember }[];
  grades?: { classId: UUID; studentId: UUID; grade: StoredGrade }[];
  statuses?: { classId: UUID; studentId: UUID; status: StatusNilai }[];
};

export class MemoryGradesRepository implements GradesRepository {
  private readonly classes: NonNullable<MemoryGradesSeed["classes"]>;
  private readonly roster: NonNullable<MemoryGradesSeed["roster"]>;
  private grades: NonNullable<MemoryGradesSeed["grades"]>;
  private statuses: NonNullable<MemoryGradesSeed["statuses"]>;

  constructor(seed: MemoryGradesSeed = {}) {
    this.classes = seed.classes ?? [];
    this.roster = seed.roster ?? [];
    this.grades = [...(seed.grades ?? [])];
    this.statuses = [...(seed.statuses ?? [])];
  }

  async getGradeSheet(_actorId: UUID, classId: UUID) {
    const classRecord = this.classes.find((record) => record.id === classId);

    if (!classRecord) throw new GradesRepositoryError("NOT_FOUND");

    const grades = new Map(
      this.grades
        .filter((record) => record.classId === classId)
        .map((record) => [record.studentId, record.grade]),
    );

    const statuses = new Map(
      this.statuses
        .filter((record) => record.classId === classId)
        .map((record) => [record.studentId, record.status]),
    );

    const rows = this.roster
      .filter((member) => member.classId === classId && member.active)
      .map((member) => member.student)
      .sort(
        (left, right) =>
          left.nim.localeCompare(right.nim) || left.studentId.localeCompare(right.studentId),
      )
      .map((student) => ({
        ...student,
        grade: grades.get(student.studentId) ?? null,
        statusNilai: statuses.get(student.studentId) ?? ("belum_input" as const),
      }));

    return gradeSheetSchema.parse({ classId, rosterVersion: classRecord.rosterVersion, rows });
  }

  async saveGradeStatus(
    _actorId: UUID,
    classId: UUID,
    input: GradeStatusInput,
  ): Promise<SavedGradeStatus> {
    if (!this.classes.some((record) => record.id === classId)) {
      throw new GradesRepositoryError("NOT_FOUND");
    }

    const isActiveStudent = this.roster.some(
      (member) =>
        member.classId === classId && member.active && member.student.studentId === input.studentId,
    );

    if (!isActiveStudent) throw new GradesRepositoryError("INVALID_STUDENT");

    this.statuses = [
      ...this.statuses.filter(
        (record) => record.classId !== classId || record.studentId !== input.studentId,
      ),
      { classId, studentId: input.studentId, status: input.status },
    ];

    return { studentId: input.studentId, statusNilai: input.status };
  }

  async saveGradeEdits(
    _actorId: UUID,
    classId: UUID,
    input: PreparedGradeEdits,
  ): Promise<SavedGradeCount> {
    const classRecord = this.classes.find((record) => record.id === classId);

    if (!classRecord) throw new GradesRepositoryError("NOT_FOUND");

    if (classRecord.rosterVersion !== input.rosterVersion) {
      throw new GradesRepositoryError("GRADE_SHEET_CONFLICT");
    }

    const activeStudentIds = new Set(
      this.roster
        .filter((member) => member.classId === classId && member.active)
        .map((member) => member.student.studentId),
    );

    const currentGrades = new Map(
      this.grades
        .filter((record) => record.classId === classId)
        .map((record) => [record.studentId, record.grade]),
    );

    for (const edit of input.edits) {
      if (!activeStudentIds.has(edit.studentId)) {
        throw new GradesRepositoryError("GRADE_SHEET_CONFLICT");
      }

      if ((currentGrades.get(edit.studentId)?.revision ?? null) !== edit.revision) {
        throw new GradesRepositoryError("GRADE_SHEET_CONFLICT");
      }
    }

    const updatedGrades = input.edits.map((edit) => ({
      classId,
      studentId: edit.studentId,
      grade: edit.grade,
    }));

    const editedIds = new Set(input.edits.map((edit) => edit.studentId));

    this.grades = [
      ...this.grades.filter(
        (record) => record.classId !== classId || !editedIds.has(record.studentId),
      ),
      ...updatedGrades,
    ];

    return { savedCount: input.edits.length };
  }
}
