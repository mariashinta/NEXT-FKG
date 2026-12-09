import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import { isIdentityRlsContextActive, withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { tahunAjaran } from "@/server/db/schema";
import {
  mapSemesterRecord,
  mapSemesterRow,
  semesterDatabaseError,
} from "./postgres-semester-mapping";
import type { SemesterListRow } from "./postgres-semester-mapping";
import { SemesterRepositoryError } from "./semester-repository";
import type { SemesterRepository } from "./semester-repository";
import type { SemesterChanges, SemesterInput, SemesterListFilters } from "./schemas";
import type { SemesterDto, UUID } from "./types";

async function readActiveSemesters(transaction: DatabaseTransaction): Promise<SemesterDto[]> {
  const rows = await transaction
    .select()
    .from(tahunAjaran)
    .where(eq(tahunAjaran.isActive, true))
    .orderBy(
      desc(tahunAjaran.tahunMulai),
      sql`CASE WHEN ${tahunAjaran.semester} = 'Ganjil' THEN 0 ELSE 1 END`,
      asc(tahunAjaran.id),
    );

  return rows.map(mapSemesterRecord);
}

async function asAdministrator<T>(
  actorId: UUID,
  operation: (transaction: DatabaseTransaction) => Promise<T>,
): Promise<T> {
  try {
    return await withIdentityRlsContext(actorId, operation);
  } catch (cause) {
    throw semesterDatabaseError(cause);
  }
}

export class PostgresSemesterRepository implements SemesterRepository {
  async list(actorId: UUID, filters: SemesterListFilters) {
    return asAdministrator(actorId, async (transaction) => {
      const where = filters.active === undefined ? sql`` : sql`WHERE is_active = ${filters.active}`;
      const offset = (filters.page - 1) * filters.limit;

      const rows = await transaction.execute<SemesterListRow>(sql`
        WITH filtered AS MATERIALIZED (
          SELECT id, tahun_mulai, tahun_selesai, semester, is_active, created_at, updated_at
          FROM academic.tahun_ajaran
          ${where}
        ),
        totals AS (SELECT count(*)::int AS total FROM filtered),
        page AS (
          SELECT * FROM filtered
          ORDER BY tahun_mulai DESC,
            CASE WHEN semester = 'Ganjil' THEN 0 ELSE 1 END,
            id ASC
          LIMIT ${filters.limit} OFFSET ${offset}
        )
        SELECT
          totals.total,
          page.id,
          page.tahun_mulai AS "startYear",
          page.tahun_selesai AS "endYear",
          page.semester AS term,
          page.is_active AS active,
          page.created_at AS "createdAt",
          page.updated_at AS "updatedAt"
        FROM totals
        LEFT JOIN page ON true
        ORDER BY page.tahun_mulai DESC NULLS LAST,
          CASE WHEN page.semester = 'Ganjil' THEN 0 ELSE 1 END NULLS LAST,
          page.id ASC NULLS LAST
      `);

      const total = rows[0]?.total;

      if (total === undefined) throw new SemesterRepositoryError("INTERNAL_ERROR");

      return {
        items: rows.filter((row) => row.id !== null).map(mapSemesterRow),
        page: filters.page,
        limit: filters.limit,
        total,
      };
    });
  }

  async get(actorId: UUID, id: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .select()
        .from(tahunAjaran)
        .where(eq(tahunAjaran.id, id))
        .limit(1);

      if (!row) throw new SemesterRepositoryError("NOT_FOUND");

      return mapSemesterRecord(row);
    });
  }

  async create(actorId: UUID, input: SemesterInput) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .insert(tahunAjaran)
        .values({
          tahunMulai: input.startYear,
          tahunSelesai: input.endYear,
          semester: input.term,
          isActive: input.active ?? false,
        })
        .returning();

      if (!row) throw new SemesterRepositoryError("INTERNAL_ERROR");

      return mapSemesterRecord(row);
    });
  }

  async update(actorId: UUID, id: UUID, changes: SemesterChanges) {
    return asAdministrator(actorId, async (transaction) => {
      const [existing] = await transaction
        .select()
        .from(tahunAjaran)
        .where(eq(tahunAjaran.id, id))
        .for("update");

      if (!existing) throw new SemesterRepositoryError("NOT_FOUND");

      const startYear = changes.startYear ?? existing.tahunMulai;
      const endYear = changes.endYear ?? existing.tahunSelesai;

      if (endYear !== startYear + 1) throw new SemesterRepositoryError("VALIDATION_ERROR");

      const values: Partial<typeof tahunAjaran.$inferInsert> = { updatedAt: new Date() };

      if (changes.startYear !== undefined) values.tahunMulai = changes.startYear;

      if (changes.endYear !== undefined) values.tahunSelesai = changes.endYear;

      if (changes.term !== undefined) values.semester = changes.term;

      const [row] = await transaction
        .update(tahunAjaran)
        .set(values)
        .where(eq(tahunAjaran.id, id))
        .returning();

      if (!row) throw new SemesterRepositoryError("NOT_FOUND");

      return mapSemesterRecord(row);
    });
  }

  async remove(actorId: UUID, id: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .delete(tahunAjaran)
        .where(eq(tahunAjaran.id, id))
        .returning({ id: tahunAjaran.id });

      if (!row) throw new SemesterRepositoryError("NOT_FOUND");

      return row;
    });
  }

  async setSemesterActive(actorId: UUID, id: UUID, active: boolean) {
    return asAdministrator(actorId, async (transaction) => {
      const [existing] = await transaction
        .select()
        .from(tahunAjaran)
        .where(eq(tahunAjaran.id, id))
        .for("update");

      if (!existing) throw new SemesterRepositoryError("NOT_FOUND");

      if (existing.isActive === active) return mapSemesterRecord(existing);

      const [row] = await transaction
        .update(tahunAjaran)
        .set({ isActive: active, updatedAt: new Date() })
        .where(eq(tahunAjaran.id, id))
        .returning();

      if (!row) throw new SemesterRepositoryError("NOT_FOUND");

      return mapSemesterRecord(row);
    });
  }

  async activeSemesters(actorId: UUID) {
    return asAdministrator(actorId, readActiveSemesters);
  }

  async activeSemestersInTransaction(actorId: UUID, transaction: DatabaseTransaction) {
    if (!(await isIdentityRlsContextActive(transaction, actorId))) {
      throw new SemesterRepositoryError("INTERNAL_ERROR");
    }

    return readActiveSemesters(transaction);
  }
}
