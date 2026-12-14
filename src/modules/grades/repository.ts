export type { GradeSheetRepository, GradesRepository } from "./types";

export type GradesRepositoryErrorCode =
  | "NOT_FOUND"
  | "GRADE_SHEET_CONFLICT"
  | "INVALID_STUDENT"
  | "INTERNAL_ERROR";

export class GradesRepositoryError extends Error {
  constructor(readonly code: GradesRepositoryErrorCode) {
    super(code);
    this.name = "GradesRepositoryError";
  }
}
