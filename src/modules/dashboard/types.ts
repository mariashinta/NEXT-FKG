import type { ArchiveCompleteness, ArchiveScope } from "@/modules/archive";
import type { Administrator } from "@/modules/identity";
import type { DashboardCounts, SemesterDto, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

export type OperationalSummary = {
  programCount: number;
  activeClassCount: number;
  activeStudentCount: number;
  archive: ArchiveCompleteness;
};

export type DashboardSnapshotReader = {
  dashboardCounts(): Promise<DashboardCounts>;
  countClassesInActiveSemesters(): Promise<number>;
  activeSemesters(): Promise<SemesterDto[]>;
  getArchiveCompleteness(scope: ArchiveScope): Promise<ArchiveCompleteness>;
};

export type DashboardRepository = {
  readInSnapshot<T>(
    actorId: UUID,
    operation: (reader: DashboardSnapshotReader) => Promise<T>,
  ): Promise<T>;
};

export type DashboardService = {
  getOperationalSummary(actor: Administrator): Promise<Result<OperationalSummary>>;
};
