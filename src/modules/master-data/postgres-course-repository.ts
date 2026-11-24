import "server-only";
import { eq, sql } from "drizzle-orm";
import { mataKuliah } from "@/server/db/schema";
import type { CourseRepository } from "./course-repository";
import { CourseRepositoryError } from "./course-repository";
import type {
  ClassCreationOptionsFilters,
  CourseCreateData,
  CourseChangeData,
  CourseFilterData,
} from "./course-schemas";
import { mapCourseRecord, mapCourseRow } from "./postgres-course-mapping";
import type { CourseListRow } from "./postgres-course-mapping";
import { getPostgresClassCreationOptions } from "./postgres-class-creation-options";
import { withCourseRlsContext } from "./postgres-course-transaction";
import type { UUID } from "./types";

export class PostgresCourseRepository implements CourseRepository {
  async list(actorId: UUID, filters: CourseFilterData) {
    return withCourseRlsContext(actorId, async (transaction) => {
      const conditions = [];

      if (filters.programId) conditions.push(sql`program_studi_id = ${filters.programId}`);

      if (filters.search) {
        conditions.push(sql`(
          position(lower(${filters.search}) in lower(kode)) > 0
          OR position(lower(${filters.search}) in lower(nama)) > 0
        )`);
      }

      const where = conditions.length ? sql`WHERE ${sql.join(conditions, sql` AND `)}` : sql``;
      const offset = (filters.page - 1) * filters.limit;

      const rows = await transaction.execute<CourseListRow>(sql`
        WITH filtered AS MATERIALIZED (
          SELECT id, kode, nama, program_studi_id, created_at, updated_at
          FROM academic.mata_kuliah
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
          page.program_studi_id AS "programId",
          page.created_at AS "createdAt",
          page.updated_at AS "updatedAt"
        FROM totals
        LEFT JOIN page ON true
        ORDER BY page.kode ASC NULLS LAST, page.id ASC NULLS LAST
      `);

      const total = rows[0]?.total;

      if (total === undefined) throw new CourseRepositoryError("INTERNAL_ERROR");

      return {
        items: rows.filter((row) => row.id !== null).map(mapCourseRow),
        page: filters.page,
        limit: filters.limit,
        total,
      };
    });
  }

  async get(actorId: UUID, id: UUID) {
    return withCourseRlsContext(actorId, async (transaction) => {
      const [row] = await transaction
        .select()
        .from(mataKuliah)
        .where(eq(mataKuliah.id, id))
        .limit(1);

      if (!row) throw new CourseRepositoryError("NOT_FOUND");

      return mapCourseRecord(row);
    });
  }

  async create(actorId: UUID, input: CourseCreateData) {
    return withCourseRlsContext(
      actorId,
      async (transaction) => {
        const [row] = await transaction
          .insert(mataKuliah)
          .values({
            kode: input.code,
            nama: input.name,
            programStudiId: input.programId,
          })
          .returning();

        if (!row) throw new CourseRepositoryError("INTERNAL_ERROR");

        return mapCourseRecord(row);
      },
      "VALIDATION_ERROR",
    );
  }

  async update(actorId: UUID, id: UUID, changes: CourseChangeData) {
    return withCourseRlsContext(
      actorId,
      async (transaction) => {
        const [existing] = await transaction
          .select()
          .from(mataKuliah)
          .where(eq(mataKuliah.id, id))
          .for("update");

        if (!existing) throw new CourseRepositoryError("NOT_FOUND");

        if (changes.programId && changes.programId !== existing.programStudiId) {
          const incompatibleClasses = await transaction.execute<{ exists: boolean }>(sql`
            SELECT EXISTS (
              SELECT 1
              FROM academic.kelas
              WHERE mata_kuliah_id = ${id}
                AND program_studi_id <> ${changes.programId}
            ) AS exists
          `);

          if (incompatibleClasses[0]?.exists) {
            throw new CourseRepositoryError("MASTER_IN_USE");
          }
        }

        const values: Partial<typeof mataKuliah.$inferInsert> = { updatedAt: new Date() };

        if (changes.code !== undefined) values.kode = changes.code;

        if (changes.name !== undefined) values.nama = changes.name;

        if (changes.programId !== undefined) values.programStudiId = changes.programId;

        const [row] = await transaction
          .update(mataKuliah)
          .set(values)
          .where(eq(mataKuliah.id, id))
          .returning();

        if (!row) throw new CourseRepositoryError("NOT_FOUND");

        return mapCourseRecord(row);
      },
      "VALIDATION_ERROR",
    );
  }

  async remove(actorId: UUID, id: UUID) {
    return withCourseRlsContext(actorId, async (transaction) => {
      const [row] = await transaction
        .delete(mataKuliah)
        .where(eq(mataKuliah.id, id))
        .returning({ id: mataKuliah.id });

      if (!row) throw new CourseRepositoryError("NOT_FOUND");

      return row;
    });
  }

  async classCreationOptions(actorId: UUID, filters: ClassCreationOptionsFilters) {
    return getPostgresClassCreationOptions(actorId, filters);
  }
}
