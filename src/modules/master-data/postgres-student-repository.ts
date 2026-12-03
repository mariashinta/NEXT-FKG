import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { mahasiswa, programStudi } from "@/server/db/schema";
import { studentDtoSchema } from "./schemas";
import type {
  StudentRepository,
  StudentFilters,
  StudentInput,
  StudentChanges,
} from "./student-repository";
import { StudentRepositoryError } from "./student-repository";
import type { StudentDto, StudentStatus, UUID } from "./types";
import type { EligibleStudentFilters } from "./types";
import { listEligibleStudents } from "./postgres-eligible-students";

type StudentListRow = {
  total: number;
  id: string | null;
  nim: string | null;
  name: string | null;
  cohortYear: number | null;
  programId: string | null;
  status: StudentStatus | null;
  email: string | null;
  phone: string | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

const databaseErrorEnvelopeSchema = z
  .object({
    code: z.string().optional(),
    constraint_name: z.string().optional(),
    constraint: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

function sqlConstraint(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.constraint_name) return envelope.data.constraint_name;

  if (envelope.data.constraint) return envelope.data.constraint;

  return sqlConstraint(envelope.data.cause);
}

function databaseError(cause: unknown): StudentRepositoryError {
  if (cause instanceof StudentRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new StudentRepositoryError("CONFLICT");

  if (sqlState(cause) === "23503") {
    if (sqlConstraint(cause) === "mahasiswa_program_studi_fk") {
      return new StudentRepositoryError("INVALID_PROGRAM");
    }

    return new StudentRepositoryError("MASTER_IN_USE");
  }

  return new StudentRepositoryError("INTERNAL_ERROR");
}

function isoDate(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();

  if (value) {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }

  throw new StudentRepositoryError("INTERNAL_ERROR");
}

function mapListRow(row: Omit<StudentListRow, "total">): StudentDto {
  if (
    row.id === null ||
    row.nim === null ||
    row.name === null ||
    row.cohortYear === null ||
    row.programId === null ||
    row.status === null
  ) {
    throw new StudentRepositoryError("INTERNAL_ERROR");
  }

  return studentDtoSchema.parse({
    id: row.id,
    nim: row.nim,
    name: row.name,
    cohortYear: row.cohortYear,
    programId: row.programId,
    status: row.status,
    email: row.email,
    phone: row.phone,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  });
}

function mapRecord(row: typeof mahasiswa.$inferSelect): StudentDto {
  return studentDtoSchema.parse({
    id: row.id,
    nim: row.nim,
    name: row.nama,
    cohortYear: row.angkatan,
    programId: row.programStudiId,
    status: row.status,
    email: row.email,
    phone: row.noTelepon,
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

export class PostgresStudentRepository implements StudentRepository {
  eligibleStudents(actorId: UUID, filters: EligibleStudentFilters) {
    return asAdministrator(actorId, (transaction) => listEligibleStudents(transaction, filters));
  }

  async list(actorId: UUID, filters: StudentFilters) {
    return asAdministrator(actorId, async (transaction) => {
      const conditions = [];

      if (filters.programId) conditions.push(sql`program_studi_id = ${filters.programId}`);

      if (filters.cohortYear) conditions.push(sql`angkatan = ${filters.cohortYear}`);

      if (filters.status) conditions.push(sql`status = ${filters.status}`);

      if (filters.search) {
        conditions.push(sql`(
          position(lower(${filters.search}) in lower(nim)) > 0
          OR position(lower(${filters.search}) in lower(nama)) > 0
        )`);
      }

      const where = conditions.length ? sql`WHERE ${sql.join(conditions, sql` AND `)}` : sql``;
      const offset = (filters.page - 1) * filters.limit;

      const rows = await transaction.execute<StudentListRow>(sql`
        WITH filtered AS MATERIALIZED (
          SELECT id, nim, nama, angkatan, program_studi_id, status, email, no_telepon,
            created_at, updated_at
          FROM academic.mahasiswa
          ${where}
        ),
        totals AS (SELECT count(*)::int AS total FROM filtered),
        page AS (
          SELECT * FROM filtered
          ORDER BY nim ASC, id ASC
          LIMIT ${filters.limit} OFFSET ${offset}
        )
        SELECT
          totals.total,
          page.id,
          page.nim,
          page.nama AS name,
          page.angkatan AS "cohortYear",
          page.program_studi_id AS "programId",
          page.status,
          page.email,
          page.no_telepon AS phone,
          page.created_at AS "createdAt",
          page.updated_at AS "updatedAt"
        FROM totals
        LEFT JOIN page ON true
        ORDER BY page.nim ASC NULLS LAST, page.id ASC NULLS LAST
      `);

      const total = rows[0]?.total;

      if (total === undefined) throw new StudentRepositoryError("INTERNAL_ERROR");

      return {
        items: rows.filter((row) => row.id !== null).map(mapListRow),
        page: filters.page,
        limit: filters.limit,
        total,
      };
    });
  }

  async get(actorId: UUID, id: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction.select().from(mahasiswa).where(eq(mahasiswa.id, id)).limit(1);

      if (!row) throw new StudentRepositoryError("NOT_FOUND");

      return mapRecord(row);
    });
  }

  async create(actorId: UUID, input: StudentInput) {
    return asAdministrator(actorId, async (transaction) => {
      const [program] = await transaction
        .select({ id: programStudi.id })
        .from(programStudi)
        .where(eq(programStudi.id, input.programId))
        .limit(1);

      if (!program) throw new StudentRepositoryError("INVALID_PROGRAM");

      const [row] = await transaction
        .insert(mahasiswa)
        .values({
          nim: input.nim,
          nama: input.name,
          angkatan: input.cohortYear,
          programStudiId: input.programId,
          status: input.status ?? "aktif",
          email: input.email ?? null,
          noTelepon: input.phone ?? null,
        })
        .returning();

      if (!row) throw new StudentRepositoryError("INTERNAL_ERROR");

      return mapRecord(row);
    });
  }

  async update(actorId: UUID, id: UUID, changes: StudentChanges) {
    return asAdministrator(actorId, async (transaction) => {
      const [existing] = await transaction
        .select({ id: mahasiswa.id })
        .from(mahasiswa)
        .where(eq(mahasiswa.id, id))
        .for("update");

      if (!existing) throw new StudentRepositoryError("NOT_FOUND");

      const values: Partial<typeof mahasiswa.$inferInsert> = { updatedAt: new Date() };

      if (changes.nim !== undefined) values.nim = changes.nim;

      if (changes.name !== undefined) values.nama = changes.name;

      if (changes.cohortYear !== undefined) values.angkatan = changes.cohortYear;

      if (changes.programId !== undefined) values.programStudiId = changes.programId;

      if (changes.status !== undefined) values.status = changes.status;

      if (changes.email !== undefined) values.email = changes.email;

      if (changes.phone !== undefined) values.noTelepon = changes.phone;

      const [row] = await transaction
        .update(mahasiswa)
        .set(values)
        .where(eq(mahasiswa.id, id))
        .returning();

      if (!row) throw new StudentRepositoryError("NOT_FOUND");

      return mapRecord(row);
    });
  }

  async remove(actorId: UUID, id: UUID) {
    return asAdministrator(actorId, async (transaction) => {
      const [row] = await transaction
        .delete(mahasiswa)
        .where(eq(mahasiswa.id, id))
        .returning({ id: mahasiswa.id });

      if (!row) throw new StudentRepositoryError("NOT_FOUND");

      return row;
    });
  }
}
