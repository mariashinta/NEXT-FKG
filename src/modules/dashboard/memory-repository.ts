import { MemoryArchiveRepository, type ArchiveSummaryRepository } from "@/modules/archive";
import { MemoryClassesRepository, type ClassesRepository } from "@/modules/classes";
import type { MasterDataRepository, UUID } from "@/modules/master-data";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import type { DashboardRepository, DashboardSnapshotReader } from "./types";

export type MemoryDashboardDependencies = {
  masterData?: Pick<MasterDataRepository, "dashboardCounts" | "activeSemesters">;
  classes?: Pick<ClassesRepository, "countClassesInActiveSemesters" | "listActiveSemesterClasses">;
  archive?: Pick<ArchiveSummaryRepository, "getCompleteness" | "listArchiveSummary">;
};

export class MemoryDashboardRepository implements DashboardRepository {
  private readonly masterData: Pick<MasterDataRepository, "dashboardCounts" | "activeSemesters">;

  private readonly classes: Pick<
    ClassesRepository,
    "countClassesInActiveSemesters" | "listActiveSemesterClasses"
  >;

  private readonly archive: Pick<
    ArchiveSummaryRepository,
    "getCompleteness" | "listArchiveSummary"
  >;

  constructor(dependencies: MemoryDashboardDependencies = {}) {
    this.masterData = dependencies.masterData ?? new MemoryMasterDataRepository();
    this.classes = dependencies.classes ?? new MemoryClassesRepository();
    this.archive = dependencies.archive ?? new MemoryArchiveRepository();
  }

  async readInSnapshot<T>(
    actorId: UUID,
    operation: (reader: DashboardSnapshotReader) => Promise<T>,
  ): Promise<T> {
    return operation({
      dashboardCounts: async () => this.masterData.dashboardCounts(),
      countClassesInActiveSemesters: () => this.classes.countClassesInActiveSemesters(actorId),
      activeSemesters: async () => this.masterData.activeSemesters(),
      listActiveSemesterClasses: (limit) => this.classes.listActiveSemesterClasses(actorId, limit),
      getArchiveCompleteness: (scope) => this.archive.getCompleteness(actorId, scope),
      listArchiveSummary: (scope) => this.archive.listArchiveSummary(actorId, scope),
    });
  }
}
