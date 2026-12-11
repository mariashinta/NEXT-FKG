import "server-only";
import {
  ArchiveRepositoryError,
  getArchiveCompletenessInTransaction,
  listArchiveSummaryInTransaction,
} from "@/modules/archive/server";
import { ClassesRepositoryError, PostgresClassesRepository } from "@/modules/classes/server";
import { DashboardCountsRepositoryError, type UUID } from "@/modules/master-data";
import {
  PostgresDashboardCountsRepository,
  PostgresSemesterRepository,
} from "@/modules/master-data/server";
import { isDatabaseUnavailable, readOnlyTransactionOptions } from "@/server/db/database-errors";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { DashboardRepositoryError } from "./repository";
import type { DashboardRepository, DashboardSnapshotReader } from "./types";

function isDependencyUnavailableRepositoryError(cause: unknown): boolean {
  if (cause instanceof DashboardCountsRepositoryError && cause.code === "DEPENDENCY_UNAVAILABLE") {
    return true;
  }

  if (cause instanceof ClassesRepositoryError && cause.code === "DEPENDENCY_UNAVAILABLE") {
    return true;
  }

  return cause instanceof ArchiveRepositoryError && cause.code === "DEPENDENCY_UNAVAILABLE";
}

function mapDashboardDatabaseError(cause: unknown): DashboardRepositoryError {
  if (cause instanceof DashboardRepositoryError) return cause;

  if (isDependencyUnavailableRepositoryError(cause) || isDatabaseUnavailable(cause)) {
    return new DashboardRepositoryError("DEPENDENCY_UNAVAILABLE", { cause });
  }

  return new DashboardRepositoryError("INTERNAL_ERROR", { cause });
}

export class PostgresDashboardRepository implements DashboardRepository {
  private readonly masterCounts = new PostgresDashboardCountsRepository();

  private readonly semesters = new PostgresSemesterRepository();

  private readonly classes = new PostgresClassesRepository();

  async readInSnapshot<T>(
    actorId: UUID,
    operation: (reader: DashboardSnapshotReader) => Promise<T>,
  ): Promise<T> {
    try {
      return await withIdentityRlsContext(
        actorId,
        async (transaction) =>
          operation({
            dashboardCounts: () =>
              this.masterCounts.dashboardCountsInTransaction(actorId, transaction),
            countClassesInActiveSemesters: () =>
              this.classes.countClassesInActiveSemestersInTransaction(actorId, transaction),
            activeSemesters: () =>
              this.semesters.activeSemestersInTransaction(actorId, transaction),
            listActiveSemesterClasses: (limit) =>
              transaction.transaction((savepoint) =>
                this.classes.listActiveSemesterClassesInTransaction(actorId, limit, savepoint),
              ),
            getArchiveCompleteness: (scope) =>
              transaction.transaction((savepoint) =>
                getArchiveCompletenessInTransaction(actorId, scope, savepoint),
              ),
            listArchiveSummary: (scope) =>
              transaction.transaction((savepoint) =>
                listArchiveSummaryInTransaction(actorId, scope, savepoint),
              ),
          }),
        readOnlyTransactionOptions,
      );
    } catch (cause) {
      throw mapDashboardDatabaseError(cause);
    }
  }
}
