export type { DashboardRepository, DashboardSnapshotReader } from "./types";

export type DashboardRepositoryErrorCode = "DEPENDENCY_UNAVAILABLE" | "INTERNAL_ERROR";

export class DashboardRepositoryError extends Error {
  constructor(
    readonly code: DashboardRepositoryErrorCode,
    options?: { cause?: unknown },
  ) {
    super(code, options);
    this.name = "DashboardRepositoryError";
  }
}
