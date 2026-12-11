import type { ArchiveCompleteness, ArchiveStatus, ArchiveSummaryRow } from "@/modules/archive";
import type { ClassContext } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import type { SemesterDto, UUID } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { DashboardRepositoryError } from "./repository";
import { operationalSummarySchema } from "./schemas";
import type {
  DashboardClassRow,
  DashboardRepository,
  DashboardService,
  DashboardSnapshotReader,
  OperationalSummary,
} from "./types";

const CLASS_LIMIT = 3;

const errorMessages: Record<DashboardRepositoryError["code"], string> = {
  DEPENDENCY_UNAVAILABLE: "Ringkasan dasbor belum dapat dimuat. Silakan coba lagi.",
  INTERNAL_ERROR: "Ringkasan dasbor belum dapat diproses. Silakan coba lagi.",
};

const sectionMessages = {
  CLASSES_UNAVAILABLE: "Daftar kelas semester aktif belum dapat dimuat. Silakan coba lagi.",
  ARCHIVE_UNAVAILABLE: "Status arsip semester aktif belum dapat dimuat. Silakan coba lagi.",
} as const;

function compareClasses(left: ClassContext, right: ClassContext): number {
  if (left.name !== right.name) return left.name < right.name ? -1 : 1;

  if (left.id === right.id) return 0;

  return left.id < right.id ? -1 : 1;
}

function archiveStatus(
  statuses: Map<UUID, ArchiveSummaryRow> | null,
  classId: UUID,
  kind: "dhk" | "dhun",
): ArchiveStatus | null {
  if (statuses === null) return null;

  return statuses.get(classId)?.[kind] ?? null;
}

function toClassRow(
  context: ClassContext,
  statuses: Map<UUID, ArchiveSummaryRow> | null,
): DashboardClassRow {
  return {
    id: context.id,
    name: context.name,
    cohortYear: context.cohortYear,
    courseName: context.course.name,
    programName: context.program.name,
    pjmkName: context.pjmk?.lecturer.name ?? null,
    activeStudentCount: context.activeStudentCount,
    dhk: archiveStatus(statuses, context.id, "dhk"),
    dhun: archiveStatus(statuses, context.id, "dhun"),
  };
}

async function readArchiveStatuses(
  reader: DashboardSnapshotReader,
  activeSemesters: SemesterDto[],
): Promise<Map<UUID, ArchiveSummaryRow> | null> {
  const statuses = new Map<UUID, ArchiveSummaryRow>();

  try {
    for (const semester of activeSemesters) {
      const rows = await reader.listArchiveSummary({ semesterId: semester.id });

      for (const row of rows) statuses.set(row.classId, row);
    }
  } catch {
    return null;
  }

  return statuses;
}

async function readClassRows(
  reader: DashboardSnapshotReader,
  activeSemesters: SemesterDto[],
): Promise<Result<DashboardClassRow[]>> {
  const candidates: ClassContext[] = [];

  try {
    for (const semester of activeSemesters) {
      const items = await reader.listClasses({ semesterId: semester.id, limit: CLASS_LIMIT });

      candidates.push(...items);
    }
  } catch {
    return failure("CLASSES_UNAVAILABLE", sectionMessages.CLASSES_UNAVAILABLE);
  }

  candidates.sort(compareClasses);

  const statuses = await readArchiveStatuses(reader, activeSemesters);

  return success(candidates.slice(0, CLASS_LIMIT).map((context) => toClassRow(context, statuses)));
}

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

async function readArchiveCompleteness(
  reader: DashboardSnapshotReader,
  activeSemesters: SemesterDto[],
): Promise<Result<ArchiveCompleteness>> {
  try {
    return success(await aggregateArchiveCompleteness(reader, activeSemesters));
  } catch {
    return failure("ARCHIVE_UNAVAILABLE", sectionMessages.ARCHIVE_UNAVAILABLE);
  }
}

export function createDashboardService(repository: DashboardRepository): DashboardService {
  return {
    async getOperationalSummary(actor: Administrator): Promise<Result<OperationalSummary>> {
      try {
        const summary = await repository.readInSnapshot(actor.id, async (reader) => {
          const counts = await reader.dashboardCounts();
          const activeClassCount = await reader.countClassesInActiveSemesters();
          const activeSemesters = await reader.activeSemesters();
          const classes = await readClassRows(reader, activeSemesters);
          const archive = await readArchiveCompleteness(reader, activeSemesters);

          return operationalSummarySchema.parse({
            programCount: counts.programCount,
            activeClassCount,
            activeStudentCount: counts.activeStudentCount,
            updatedAt: new Date().toISOString(),
            classes,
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
