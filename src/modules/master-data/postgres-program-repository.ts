import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { programStudi } from "@/server/db/schema";
import { programDtoSchema } from "./schemas";
import { ProgramRepositoryError } from "./program-repository";
import type {
  ProgramChanges,
  ProgramFilters,
  ProgramInput,
  ProgramRepository,
} from "./program-repository";
import type { ProgramDto, UUID } from "./types";

type ProgramListRow = {
  total: number;
  id: string | null;
  code: string | null;
  name: string | null;
  level: "PPDGS" | "S2" | "S3" | null;
  defaultCapacity: number | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

type ProgramRankRow = { page: number | null };

const databaseErrorEnvelopeSchema = z
  .object({
    code: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

function databaseError(cause: unknown): ProgramRepositoryError {
  if (cause instanceof ProgramRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new ProgramRepositoryError("CONFLICT");

  if (sqlState(cause) === "23503") return new ProgramRepositoryError("MASTER_IN_USE");

  return new ProgramRepositoryError("INTERNAL_ERROR");
}

function isoDate(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();

  if (value) {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }

  throw new ProgramRepositoryError("INTERNAL_ERROR");
}

function mapRow(row: Omit<ProgramListRow, "total">): ProgramDto {
  if (
    row.id === null ||
    row.code === null ||
    row.name === null ||
    row.level === null ||
    row.defaultCapacity === null
  ) {
    throw new ProgramRepositoryError("INTERNAL_ERROR");
  }

  return programDtoSchema.parse({
    id: row.id,
    code: row.code,
    name: row.name,
    level: row.level,
    defaultCapacity: row.defaultCapacity,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  });
}

function mapRecord(row: typeof programStudi.$inferSelect): ProgramDto {
  return programDtoSchema.parse({
    id: row.id,
    code: row.kode,
    name: row.nama,
    level: row.jenjang,
    defaultCapacity: row.kapasitasDefault,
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

export class PostgresProgramRepository implements ProgramRepository {
  async findListPage(actorId: UUID, id: UUID, pageSize: number) {
    return asAdministrator(actorId, async (transaction) => {
      const rows = await transaction.execute<ProgramRankRow>(sql`
        WITH ranked AS (
          SELECT id, row_number() OVER (ORDER BY kode ASC, id ASC) AS ordinal
          FROM academic.program_studi
        )
        SELECT ceil(ordinal::numeric / ${pageSize})::int AS page
        FROM ranked
        WHERE id = ${id}
        LIMIT 1
      `);

      const page = rows[0]?.page;

      if (page === undefined || page === null) throw new ProgramRepositoryError("NOT_FOUND");

      return page;
    });
  }

  async list(actorId: UUID, filters: ProgramFilters) {
    return asAdministrator(actorId, async (transaction) => {
      const conditions = [];

      if (filters.level) conditions.push(sql`jenjang = ${filters.level}`);

      if (filters.search) {
        conditions.push(sql`(
          position(lower(${filters.search}) in lower(kode)) > 0
          OR position(lower(${filters.search}) in lower(nama)) > 0
        )`);
      }

      const where = conditions.length ? sql`WHERE ${sql.join(conditions, sql` AND `)}` : sql``;
      const offset = (filters.page - 1) * filters.limit;

      const rows = await transaction.execute<ProgramListRow>(sql`
        WITH filtered AS MATERIALIZED (
          SELECT id, kode, nama, jenjang, kapasitas_default, created_at, updated_at
          FROM academic.program_studi
          ${where}
        ),
        totals AS (SELECT count(*)::int AS total FROM filtered),
        page AS (
          SELECT * FROM filtered
          ORDER BY kode ASC, id ASC
          LIMIT ${filters.limit} OFFSET ${offset}
        )
        SELECT
          totals.total,
          page.id,
          page.kode AS code,
          page.nama AS name,
          page.jenjang AS level,
          page.kapasitas_default AS "defaultCapacity",
          page.created_at AS "createdAt",
          page.updated_at AS "updatedAt"
        FROM totals
        LEFT JOIN page ON true
        ORDER BY page.kode ASC NULLS LAST, page.id ASC NULLS LAST
      `);

      const total = rows[0]?.total;

      if (total === undefined) throw new ProgramRepositoryError("INTERNAL_ERROR");

      return {
        items: rows.filter((row) => row.id !== null).map(mapRow),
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
        .from(programStudi)
        .where(eq(programStudi.id, id))
        .limit(1);

      if (!row) throw new ProgramRepositoryError("NOT_FOUND");

      return mapRecord(row);
    });
  }

  async create(actorId: UUID, input: ProgramInput) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .insert(programStudi)
        .values({
          kode: input.code,
          nama: input.name,
          jenjang: input.level,
          kapasitasDefault: input.defaultCapacity,
        })
        .returning();

      if (!row) throw new ProgramRepositoryError("INTERNAL_ERROR");

      return mapRecord(row);
    });
  }

  async update(actorId: UUID, id: UUID, changes: ProgramChanges) {
    return asAdministrator(actorId, async (transaction) => {
      const [existing] = await transaction
        .select({ id: programStudi.id })
        .from(programStudi)
        .where(eq(programStudi.id, id))
        .for("update");

      if (!existing) throw new ProgramRepositoryError("NOT_FOUND");

      const values: Partial<typeof programStudi.$inferInsert> = { updatedAt: new Date() };

      if (changes.code !== undefined) values.kode = changes.code;

      if (changes.name !== undefined) values.nama = changes.name;

      if (changes.level !== undefined) values.jenjang = changes.level;

      if (changes.defaultCapacity !== undefined) values.kapasitasDefault = changes.defaultCapacity;

      const [row] = await transaction
        .update(programStudi)
        .set(values)
        .where(eq(programStudi.id, id))
        .returning();

      if (!row) throw new ProgramRepositoryError("NOT_FOUND");

      return mapRecord(row);
    });
  }

  async remove(actorId: UUID, id: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .delete(programStudi)
        .where(eq(programStudi.id, id))
        .returning({ id: programStudi.id });

      if (!row) throw new ProgramRepositoryError("NOT_FOUND");

      return row;
    });
  }
}
