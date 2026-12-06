import { gradeSheetSchema } from "./schemas";
import { GradesRepositoryError } from "./repository";
import { mockSavedCount } from "./mocks";
import type { GradeEdits, GradesRepository, SavedGradeCount, StoredGrade } from "./types";
import type { UUID } from "@/modules/master-data";
import type { RosterMember } from "@/modules/classes";

type MemoryGradesSeed = {
  classes?: { id: UUID; rosterVersion: number }[];
  roster?: { classId: UUID; active: boolean; student: RosterMember }[];
  grades?: { classId: UUID; studentId: UUID; grade: StoredGrade }[];
};

export class MemoryGradesRepository implements GradesRepository {
  constructor(private readonly seed: MemoryGradesSeed = {}) {}

  async getGradeSheet(_actorId: UUID, classId: UUID) {
    const classRecord = this.seed.classes?.find((record) => record.id === classId);

    if (!classRecord) throw new GradesRepositoryError("NOT_FOUND");

    const grades = new Map(
      (this.seed.grades ?? [])
        .filter((record) => record.classId === classId)
        .map((record) => [record.studentId, record.grade]),
    );

    const rows = (this.seed.roster ?? [])
      .filter((member) => member.classId === classId && member.active)
      .map((member) => member.student)
      .sort(
        (left, right) =>
          left.nim.localeCompare(right.nim) || left.studentId.localeCompare(right.studentId),
      )
      .map((student) => ({ ...student, grade: grades.get(student.studentId) ?? null }));

    return gradeSheetSchema.parse({ classId, rosterVersion: classRecord.rosterVersion, rows });
  }

  saveGradeEdits(_classId: UUID, input: GradeEdits): SavedGradeCount {
    return mockSavedCount(input.edits.length);
  }
}
