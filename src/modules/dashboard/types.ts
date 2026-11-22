import type { Administrator } from "@/modules/identity";
import type { ArchiveCompleteness } from "@/modules/archive";
import type { Result } from "@/modules/shared";

export type OperationalSummary = {
  programCount: number;
  activeClassCount: number;
  activeStudentCount: number;
  archive: ArchiveCompleteness;
};

export type DashboardRepository = {
  getOperationalSummary(): OperationalSummary;
};

export type DashboardService = {
  getOperationalSummary(actor: Administrator): Promise<Result<OperationalSummary>>;
};
