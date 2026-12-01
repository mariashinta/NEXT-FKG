import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { dosen } from "@/server/db/schema";
import { lecturerDtoSchema } from "./schemas";
import type { EligibleLecturerFilterData, LecturerFilterData } from "./schemas";
import { LecturerRepositoryError } from "./lecturer-repository";
import type { LecturerRepository } from "./lecturer-repository";
import type { LecturerDto, UUID } from "./types";

type LecturerListRow = {
  total: number;
  id: string | null;
  nip: string | null;
  name: string | null;
  department: string | null;
  active: boolean | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

const databaseErrorEnvelopeSchema = z
  .object({ code: z.string().optional(), cause: z.unknown().optional() })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

function databaseError(cause: unknown): LecturerRepositoryError {
  if (cause instanceof LecturerRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new LecturerRepositoryError("CONFLICT");

  if (sqlState(cause) === "23503") return new LecturerRepositoryError("MASTER_IN_USE");

  return new LecturerRepositoryError("INTERNAL_ERROR");
}

function isoDate(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();

  if (value) {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }

  throw new LecturerRepositoryError("INTERNAL_ERROR");
}

function mapRow(row: LecturerListRow): LecturerDto {
  if (
    row.id === null ||
    row.nip === null ||
    row.name === null ||
    row.department === null ||
    row.active === null
  ) {
    throw new LecturerRepositoryError("INTERNAL_ERROR");
  }

  return lecturerDtoSchema.parse({
    id: row.id,
    nip: row.nip,
    name: row.name,
    department: row.department,
    active: row.active,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  });
}

function mapRecord(row: typeof dosen.$inferSelect): LecturerDto {
  return lecturerDtoSchema.parse({
    id: row.id,
    nip: row.nip,
    name: row.nama,
    department: row.departemen,
    active: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

async function asAdministrator<T>(
  actorId: UUID,
  operation: (transaction: DatabaseTransaction) => Promise<T>,
): Promise<T> {
  try {
    return await withIdentityRlsContext(actorId, operation);
  } catch (cause) {
    throw databaseError(cause);
  }
}

async function listPage(
  transaction: DatabaseTransaction,
  filters: LecturerFilterData | EligibleLecturerFilterData,
  activeOnly: boolean,
) {
  const conditions = [];

  if (activeOnly) conditions.push(sql`is_active = true`);

  if (!activeOnly && "active" in filters && filters.active !== undefined) {
    conditions.push(sql`is_active = ${filters.active}`);
  }

  if (filters.department) conditions.push(sql`departemen = ${filters.department}`);

  if (filters.search) {
    conditions.push(sql`(
      position(lower(${filters.search}) in lower(nip)) > 0
      OR position(lower(${filters.search}) in lower(nama)) > 0
    )`);
  }

  const where = conditions.length ? sql`WHERE ${sql.join(conditions, sql` AND `)}` : sql``;
  const offset = (filters.page - 1) * filters.limit;

  const rows = await transaction.execute<LecturerListRow>(sql`
    WITH filtered AS MATERIALIZED (
      SELECT id, nip, nama, departemen, is_active, created_at, updated_at
      FROM academic.dosen
      ${where}
    ),
    totals AS (SELECT count(*)::int AS total FROM filtered),
    page AS (
      SELECT * FROM filtered
      ORDER BY nip ASC, id ASC
      LIMIT ${filters.limit} OFFSET ${offset}
    )
    SELECT
      totals.total,
      page.id,
      page.nip,
      page.nama AS name,
      page.departemen AS department,
      page.is_active AS active,
      page.created_at AS "createdAt",
      page.updated_at AS "updatedAt"
    FROM totals
    LEFT JOIN page ON true
    ORDER BY page.nip ASC NULLS LAST, page.id ASC NULLS LAST
  `);

  const total = rows[0]?.total;

  if (total === undefined) throw new LecturerRepositoryError("INTERNAL_ERROR");

  return {
    items: rows.filter((row) => row.id !== null).map(mapRow),
    page: filters.page,
    limit: filters.limit,
    total,
  };
}

export class PostgresLecturerRepository implements LecturerRepository {
  async list(actorId: UUID, filters: LecturerFilterData) {
    return asAdministrator(actorId, (transaction) => listPage(transaction, filters, false));
  }

  async listSummary(actorId: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [summary] = await transaction.execute<{ total: number; departments: string[] }>(sql`
        SELECT
          count(*)::int AS total,
          COALESCE(array_agg(DISTINCT departemen ORDER BY departemen), ARRAY[]::text[]) AS departments
        FROM academic.dosen
      `);

      if (!summary || !Array.isArray(summary.departments)) {
        throw new LecturerRepositoryError("INTERNAL_ERROR");
      }

      return summary;
    });
  }

  async eligibleLecturers(actorId: UUID, filters: EligibleLecturerFilterData) {
    return asAdministrator(actorId, (transaction) => listPage(transaction, filters, true));
  }

  async get(actorId: UUID, id: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction.select().from(dosen).where(eq(dosen.id, id)).limit(1);

      if (!row) throw new LecturerRepositoryError("NOT_FOUND");

      return mapRecord(row);
    });
  }

  async create(actorId: UUID, input: Parameters<LecturerRepository["create"]>[1]) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .insert(dosen)
        .values({
          nip: input.nip,
          nama: input.name,
          departemen: input.department,
          isActive: input.active,
        })
        .returning();

      if (!row) throw new LecturerRepositoryError("INTERNAL_ERROR");

      return mapRecord(row);
    });
  }

  async update(actorId: UUID, id: UUID, changes: Parameters<LecturerRepository["update"]>[2]) {
    return asAdministrator(actorId, async (transaction) => {
      const [existing] = await transaction
        .select({ id: dosen.id })
        .from(dosen)
        .where(eq(dosen.id, id))
        .for("update");

      if (!existing) throw new LecturerRepositoryError("NOT_FOUND");

      const values: Partial<typeof dosen.$inferInsert> = { updatedAt: new Date() };

      if (changes.nip !== undefined) values.nip = changes.nip;

      if (changes.name !== undefined) values.nama = changes.name;

      if (changes.department !== undefined) values.departemen = changes.department;

      if (changes.active !== undefined) values.isActive = changes.active;

      const [row] = await transaction.update(dosen).set(values).where(eq(dosen.id, id)).returning();

      if (!row) throw new LecturerRepositoryError("NOT_FOUND");

      return mapRecord(row);
    });
  }

  async remove(actorId: UUID, id: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .delete(dosen)
        .where(eq(dosen.id, id))
        .returning({ id: dosen.id });

      if (!row) throw new LecturerRepositoryError("NOT_FOUND");

      return row;
    });
  }
}
