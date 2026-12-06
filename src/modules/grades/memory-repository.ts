import { gradeSheetSchema } from "./schemas";
import { GradesRepositoryError } from "./repository";
import { convertNumericGrade } from "./grade-conversion";
import type {
  GradeEdit,
  GradeEdits,
  GradesRepository,
  SavedGradeCount,
  StoredGrade,
} from "./types";
import type { UUID } from "@/modules/master-data";
import type { RosterMember } from "@/modules/classes";

type MemoryGradesSeed = {
  classes?: { id: UUID; rosterVersion: number }[];
  roster?: { classId: UUID; active: boolean; student: RosterMember }[];
  grades?: { classId: UUID; studentId: UUID; grade: StoredGrade }[];
};

export class MemoryGradesRepository implements GradesRepository {
  private readonly classes: NonNullable<MemoryGradesSeed["classes"]>;
  private readonly roster: NonNullable<MemoryGradesSeed["roster"]>;
  private grades: NonNullable<MemoryGradesSeed["grades"]>;

  constructor(seed: MemoryGradesSeed = {}) {
    this.classes = seed.classes ?? [];
    this.roster = seed.roster ?? [];
    this.grades = [...(seed.grades ?? [])];
  }

  async getGradeSheet(_actorId: UUID, classId: UUID) {
    const classRecord = this.classes.find((record) => record.id === classId);

    if (!classRecord) throw new GradesRepositoryError("NOT_FOUND");

    const grades = new Map(
      this.grades
        .filter((record) => record.classId === classId)
        .map((record) => [record.studentId, record.grade]),
    );

    const rows = this.roster
      .filter((member) => member.classId === classId && member.active)
      .map((member) => member.student)
      .sort(
        (left, right) =>
          left.nim.localeCompare(right.nim) || left.studentId.localeCompare(right.studentId),
      )
      .map((student) => ({ ...student, grade: grades.get(student.studentId) ?? null }));

    return gradeSheetSchema.parse({ classId, rosterVersion: classRecord.rosterVersion, rows });
  }

  async saveGradeEdits(_actorId: UUID, classId: UUID, input: GradeEdits): Promise<SavedGradeCount> {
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
      grade: gradeFromEdit(edit),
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

function gradeFromEdit(edit: GradeEdit): StoredGrade {
  const revision = edit.revision === null ? 1 : edit.revision + 1;

  if (edit.method === "huruf") {
    return { method: "huruf", numericGrade: null, letterGrade: edit.letterGrade, revision };
  }

  const letterGrade = convertNumericGrade(edit.numericGrade);

  if (letterGrade === null) throw new GradesRepositoryError("INTERNAL_ERROR");

  return { method: "angka", numericGrade: edit.numericGrade, letterGrade, revision };
}
