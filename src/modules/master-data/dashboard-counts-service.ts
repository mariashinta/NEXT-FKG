import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { DashboardCountsRepositoryError } from "./dashboard-counts-repository";
import type { DashboardCountsRepository } from "./dashboard-counts-repository";
import { dashboardCountsSchema } from "./dashboard-counts-schemas";
import type { DashboardCounts } from "./types";

export type DashboardCountsService = {
  dashboardCounts(actor: Administrator): Promise<Result<DashboardCounts>>;
};

const errorMessages: Record<DashboardCountsRepositoryError["code"], string> = {
  DEPENDENCY_UNAVAILABLE: "Ringkasan data master belum dapat dimuat. Coba lagi.",
  INTERNAL_ERROR: "Ringkasan data master belum dapat diproses. Coba lagi.",
};

export function createDashboardCountsService(
  repository: DashboardCountsRepository,
): DashboardCountsService {
  return {
    async dashboardCounts(actor: Administrator): Promise<Result<DashboardCounts>> {
      try {
        const counts = await repository.dashboardCounts(actor.id);

        return success(dashboardCountsSchema.parse(counts));
      } catch (error) {
        if (error instanceof DashboardCountsRepositoryError) {
          return failure(error.code, errorMessages[error.code]);
        }

        return failure("INTERNAL_ERROR", errorMessages.INTERNAL_ERROR);
      }
    },
  };
}
