import type { ArchiveCompleteness } from "@/modules/archive";
import type { Administrator } from "@/modules/identity";
import type { SemesterDto } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { DashboardRepositoryError } from "./repository";
import { operationalSummarySchema } from "./schemas";
import type {
  DashboardRepository,
  DashboardService,
  DashboardSnapshotReader,
  OperationalSummary,
} from "./types";

const errorMessages: Record<DashboardRepositoryError["code"], string> = {
  DEPENDENCY_UNAVAILABLE: "Ringkasan dasbor belum dapat dimuat. Silakan coba lagi.",
  INTERNAL_ERROR: "Ringkasan dasbor belum dapat diproses. Silakan coba lagi.",
};

async function aggregateArchiveCompleteness(
  reader: DashboardSnapshotReader,
  activeSemesters: SemesterDto[],
): Promise<ArchiveCompleteness> {
  let classCount = 0;
  let dhkUploaded = 0;
  let dhunUploaded = 0;
  let completeClassCount = 0;

  for (const semester of activeSemesters) {
    const completeness = await reader.getArchiveCompleteness({ semesterId: semester.id });
    classCount += completeness.classCount;
    dhkUploaded += completeness.dhkUploaded;
    dhunUploaded += completeness.dhunUploaded;
    completeClassCount += completeness.completeClassCount;
  }

  return {
    classCount,
    dhkUploaded,
    dhunUploaded,
    completeClassCount,
  };
}

export function createDashboardService(repository: DashboardRepository): DashboardService {
  return {
    async getOperationalSummary(actor: Administrator): Promise<Result<OperationalSummary>> {
      try {
        const summary = await repository.readInSnapshot(actor.id, async (reader) => {
          const counts = await reader.dashboardCounts();
          const activeClassCount = await reader.countClassesInActiveSemesters();
          const activeSemesters = await reader.activeSemesters();
          const archive = await aggregateArchiveCompleteness(reader, activeSemesters);

          return operationalSummarySchema.parse({
            programCount: counts.programCount,
            activeClassCount,
            activeStudentCount: counts.activeStudentCount,
            archive,
          });
        });

        return success(summary);
      } catch (error) {
        if (error instanceof DashboardRepositoryError) {
          return failure(error.code, errorMessages[error.code]);
        }

        return failure("INTERNAL_ERROR", errorMessages.INTERNAL_ERROR);
      }
    },
  };
}
