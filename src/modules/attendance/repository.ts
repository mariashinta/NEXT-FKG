export type AttendanceRepositoryErrorCode =
  | "NOT_FOUND"
  | "INVALID_LECTURER"
  | "STORAGE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export class AttendanceRepositoryError extends Error {
  constructor(readonly code: AttendanceRepositoryErrorCode) {
    super(code);
    this.name = "AttendanceRepositoryError";
  }
}

export type { AttendanceObjectStore, AttendanceRepository } from "./types";
