import "server-only";
import { sql } from "drizzle-orm";
import { isDatabaseUnavailable, readOnlyTransactionOptions } from "@/server/db/database-errors";
import type { DatabaseTransaction } from "@/server/db/database";
import { isIdentityRlsContextActive, withIdentityRlsContext } from "@/server/db/identity-context";
import {
  DashboardCountsRepositoryError,
  type DashboardCountsRepository,
} from "./dashboard-counts-repository";
import { dashboardCountsSchema } from "./dashboard-counts-schemas";
import type { DashboardCounts, UUID } from "./types";

async function readDashboardCounts(transaction: DatabaseTransaction): Promise<DashboardCounts> {
  const [row] = await transaction.execute<DashboardCounts>(sql`
    SELECT
      (SELECT count(*)::int FROM academic.program_studi) AS "programCount",
      (SELECT count(*)::int FROM academic.mahasiswa WHERE status = 'aktif') AS "activeStudentCount"
  `);

  if (!row) throw new DashboardCountsRepositoryError("INTERNAL_ERROR");

  return dashboardCountsSchema.parse(row);
}

function mapDashboardCountsError(cause: unknown): DashboardCountsRepositoryError {
  if (cause instanceof DashboardCountsRepositoryError) return cause;

  if (isDatabaseUnavailable(cause)) {
    return new DashboardCountsRepositoryError("DEPENDENCY_UNAVAILABLE", { cause });
  }

  return new DashboardCountsRepositoryError("INTERNAL_ERROR", { cause });
}

export class PostgresDashboardCountsRepository implements DashboardCountsRepository {
  async dashboardCounts(actorId: UUID): Promise<DashboardCounts> {
    try {
      return await withIdentityRlsContext(actorId, readDashboardCounts, readOnlyTransactionOptions);
    } catch (cause) {
      throw mapDashboardCountsError(cause);
    }
  }

  async dashboardCountsInTransaction(
    actorId: UUID,
    transaction: DatabaseTransaction,
  ): Promise<DashboardCounts> {
    try {
      if (!(await isIdentityRlsContextActive(transaction, actorId))) {
        throw new DashboardCountsRepositoryError("INTERNAL_ERROR");
      }

      return await readDashboardCounts(transaction);
    } catch (cause) {
      throw mapDashboardCountsError(cause);
    }
  }
}
