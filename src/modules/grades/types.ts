import type { Administrator } from "@/modules/identity";
import type { RosterMember } from "@/modules/classes";
import type { Result } from "@/modules/shared";
import type { UUID } from "@/modules/master-data";

export type LetterGrade = "A" | "B+" | "B" | "C+" | "C" | "D" | "E";

export type StoredGrade =
  | { method: "angka"; numericGrade: number; letterGrade: LetterGrade; revision: number }
  | { method: "huruf"; numericGrade: null; letterGrade: LetterGrade; revision: number };

export type GradeRow = RosterMember & { grade: StoredGrade | null };

export type GradeSheet = { classId: UUID; rosterVersion: number; rows: GradeRow[] };

export type GradeEdit =
  | { studentId: UUID; revision: number | null; method: "angka"; numericGrade: number }
  | { studentId: UUID; revision: number | null; method: "huruf"; letterGrade: LetterGrade };

export type GradeEdits = { rosterVersion: number; edits: GradeEdit[] };

export type PreparedGradeEdit = { studentId: UUID; revision: number | null; grade: StoredGrade };

export type PreparedGradeEdits = { rosterVersion: number; edits: PreparedGradeEdit[] };

export type SavedGradeCount = { savedCount: number };

export type GradesRepository = {
  getGradeSheet(actorId: UUID, classId: UUID): Promise<GradeSheet>;
  saveGradeEdits(actorId: UUID, classId: UUID, input: PreparedGradeEdits): Promise<SavedGradeCount>;
};

export type GradeSheetRepository = Pick<GradesRepository, "getGradeSheet">;

export type GradesService = {
  getGradeSheet(actor: Administrator, classId: UUID): Promise<Result<GradeSheet>>;
  saveGradeEdits(
    actor: Administrator,
    classId: UUID,
    input: GradeEdits,
  ): Promise<Result<SavedGradeCount>>;
};
