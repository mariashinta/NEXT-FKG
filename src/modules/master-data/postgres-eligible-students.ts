import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { mapListRow } from "./postgres-student-list-mapping";
import type { StudentListRow } from "./postgres-student-list-mapping";
import type { EligibleStudentFilters, Page, StudentDto } from "./types";

function whereClause(filters: EligibleStudentFilters) {
  const conditions = [];

  if (filters.programId) conditions.push(sql`program_studi_id = ${filters.programId}`);

  if (filters.cohortYear) conditions.push(sql`angkatan = ${filters.cohortYear}`);

  if (filters.search) {
    conditions.push(sql`(
      position(lower(${filters.search}) in lower(nim)) > 0
      OR position(lower(${filters.search}) in lower(nama)) > 0
    )`);
  }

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

  const rows = await transaction.execute<StudentListRow>(sql`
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
    items: rows.filter((row) => row.id !== null).map(mapListRow),
    page,
    limit,
    total,
  };
}
