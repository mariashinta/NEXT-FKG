import type {
  ArchiveCompleteness,
  ArchiveScope,
  ArchiveStatus,
  ArchiveSummaryRow,
} from "@/modules/archive";
import type { ClassContext } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import type { DashboardCounts, SemesterDto, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

export type DashboardClassRow = {
  id: UUID;
  name: string;
  cohortYear: number;
  courseName: string;
  programName: string;
  pjmkName: string | null;
  activeStudentCount: number;
  dhk: ArchiveStatus | null;
  dhun: ArchiveStatus | null;
};

export type OperationalSummary = {
  programCount: number;
  activeClassCount: number;
  activeStudentCount: number;
  updatedAt: string;
  classes: Result<DashboardClassRow[]>;
  archive: Result<ArchiveCompleteness>;
};

export type DashboardClassFilter = {
  semesterId: UUID;
  limit: number;
};

export type DashboardSnapshotReader = {
  dashboardCounts(): Promise<DashboardCounts>;
  countClassesInActiveSemesters(): Promise<number>;
  activeSemesters(): Promise<SemesterDto[]>;
  listClasses(filter: DashboardClassFilter): Promise<ClassContext[]>;
  getArchiveCompleteness(scope: ArchiveScope): Promise<ArchiveCompleteness>;
  listArchiveSummary(scope: ArchiveScope): Promise<ArchiveSummaryRow[]>;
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
