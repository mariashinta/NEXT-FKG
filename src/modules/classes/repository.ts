export type { ClassesRepository } from "./types";

export type ClassesRepositoryErrorCode =
  | "NOT_FOUND"
  | "SEMESTER_INACTIVE"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "STUDENT_ALREADY_ENROLLED"
  | "INVALID_TRANSITION"
  | "DEPENDENCY_UNAVAILABLE"
  | "INTERNAL_ERROR";

export type ClassesRepositoryIssue = { field: string; message: string };

export class ClassesRepositoryError extends Error {
  constructor(
    readonly code: ClassesRepositoryErrorCode,
    readonly issue?: ClassesRepositoryIssue,
  ) {
    super(code);
    this.name = "ClassesRepositoryError";
  }
}
