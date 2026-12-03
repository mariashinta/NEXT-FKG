import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { studentDtoSchema } from "./schemas";
import type { EligibleStudentFilters, Page, StudentDto, UUID } from "./types";

type EligibleStudentRow = {
  total: number;
  id: UUID | null;
  nim: string | null;
  name: string | null;
  cohortYear: number | null;
  programId: UUID | null;
  status: StudentDto["status"] | null;
  email: string | null;
  phone: string | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

function dateTime(value: Date | string | null): string {
  const parsed = value instanceof Date ? value : new Date(value ?? "");

  if (Number.isNaN(parsed.getTime())) throw new Error("Invalid student timestamp.");

  return parsed.toISOString();
}

function mapRow(row: Omit<EligibleStudentRow, "total">): StudentDto {
  if (
    row.id === null ||
    row.nim === null ||
    row.name === null ||
    row.cohortYear === null ||
    row.programId === null ||
    row.status === null
  ) {
    throw new Error("Eligible student query returned an incomplete row.");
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
    createdAt: dateTime(row.createdAt),
    updatedAt: dateTime(row.updatedAt),
  });
}

function whereClause(filters: EligibleStudentFilters) {
  const conditions = [];

  if (filters.programId) conditions.push(sql`program_studi_id = ${filters.programId}`);

  if (filters.cohortYear) conditions.push(sql`angkatan = ${filters.cohortYear}`);

  if (filters.excludedStudentIds.length > 0) {
    conditions.push(
      sql`id NOT IN (${sql.join(
        filters.excludedStudentIds.map((id) => sql`${id}::uuid`),
        sql`, `,
      )})`,
    );
  }

  return conditions.length ? sql`WHERE ${sql.join(conditions, sql` AND `)}` : sql``;
}

export async function listEligibleStudents(
  transaction: DatabaseTransaction,
  filters: EligibleStudentFilters,
): Promise<Page<StudentDto>> {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 25;
  const offset = (page - 1) * limit;
  const where = whereClause(filters);

  const rows = await transaction.execute<EligibleStudentRow>(sql`
    WITH filtered AS MATERIALIZED (
      SELECT id, nim, nama, angkatan, program_studi_id, status, email, no_telepon,
        created_at, updated_at
      FROM academic.mahasiswa
      ${where}
    ),
    totals AS (SELECT count(*)::int AS total FROM filtered),
    selected_page AS (
      SELECT * FROM filtered
      ORDER BY nim ASC, id ASC
      LIMIT ${limit} OFFSET ${offset}
    )
    SELECT
      totals.total,
      selected_page.id,
      selected_page.nim,
      selected_page.nama AS name,
      selected_page.angkatan AS "cohortYear",
      selected_page.program_studi_id AS "programId",
      selected_page.status,
      selected_page.email,
      selected_page.no_telepon AS phone,
      selected_page.created_at AS "createdAt",
      selected_page.updated_at AS "updatedAt"
    FROM totals
    LEFT JOIN selected_page ON true
    ORDER BY selected_page.nim ASC NULLS LAST, selected_page.id ASC NULLS LAST
  `);

  const total = rows[0]?.total;

  if (total === undefined) throw new Error("Eligible student query returned no total.");

  return {
    items: rows.filter((row) => row.id !== null).map(mapRow),
    page,
    limit,
    total,
  };
}
