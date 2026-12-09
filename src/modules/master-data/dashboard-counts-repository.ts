import type { DashboardCounts, UUID } from "./types";

export type DashboardCountsRepositoryErrorCode = "DEPENDENCY_UNAVAILABLE" | "INTERNAL_ERROR";

export class DashboardCountsRepositoryError extends Error {
  constructor(
    readonly code: DashboardCountsRepositoryErrorCode,
    options?: { cause?: unknown },
  ) {
    super(code, options);
    this.name = "DashboardCountsRepositoryError";
  }
}

export type DashboardCountsRepository = {
  dashboardCounts(actorId: UUID): Promise<DashboardCounts>;
};
