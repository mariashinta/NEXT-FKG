import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { readOnlyTransactionOptions } from "@/server/db/database-errors";
import type { DatabaseTransaction } from "@/server/db/database";
import { isIdentityRlsContextActive } from "@/server/db/identity-context";
import { kelas, tahunAjaran } from "@/server/db/schema";
import { asAdministrator, mapClassesDatabaseError } from "./postgres-repository-common";
import { ClassesRepositoryError } from "./repository";
import type { UUID } from "./types";

const classCountSchema = z.number().int().nonnegative();

async function readActiveSemesterClassCount(transaction: DatabaseTransaction): Promise<number> {
  const [row] = await transaction
    .select({ count: sql<number>`count(*)::int` })
    .from(kelas)
    .innerJoin(tahunAjaran, eq(tahunAjaran.id, kelas.tahunAjaranId))
    .where(eq(tahunAjaran.isActive, true));

  if (!row) throw new ClassesRepositoryError("INTERNAL_ERROR");

  return classCountSchema.parse(row.count);
}

export function countPostgresClassesInActiveSemesters(actorId: UUID): Promise<number> {
  return asAdministrator(actorId, readActiveSemesterClassCount, readOnlyTransactionOptions);
}

export async function countPostgresClassesInActiveSemestersInTransaction(
  actorId: UUID,
  transaction: DatabaseTransaction,
): Promise<number> {
  try {
    if (!(await isIdentityRlsContextActive(transaction, actorId))) {
      throw new ClassesRepositoryError("INTERNAL_ERROR");
    }

    return await readActiveSemesterClassCount(transaction);
  } catch (cause) {
    throw mapClassesDatabaseError(cause);
  }
}
