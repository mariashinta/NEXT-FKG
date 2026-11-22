import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { DashboardRepository, DashboardService, OperationalSummary } from "./types";

export function createDashboardService(repository: DashboardRepository): DashboardService {
  return {
    async getOperationalSummary(_actor: Administrator): Promise<Result<OperationalSummary>> {
      return success(repository.getOperationalSummary());
    },
  };
}
