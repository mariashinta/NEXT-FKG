import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { CourseRepositoryError } from "./course-repository";
import type { ClassCreationOptionsFilters } from "./course-schemas";
import { courseDtoSchema, programDtoSchema, semesterDtoSchema } from "./schemas";
import { withCourseRlsContext } from "./postgres-course-transaction";
import type { ClassCreationOptions, UUID } from "./types";

type OptionsRow = {
  semesters: unknown;
  programs: unknown;
  courses: unknown;
  selectedProgramExists: boolean;
};

export async function getPostgresClassCreationOptions(
  actorId: UUID,
  filters: ClassCreationOptionsFilters,
): Promise<ClassCreationOptions> {
  return withCourseRlsContext(actorId, async (transaction) => {
    const selectedProgramExists = filters.programId
      ? sql`EXISTS (
          SELECT 1
          FROM academic.program_studi
          WHERE id = ${filters.programId}
        )`
      : sql`true`;

    const courseFilter = filters.programId
      ? sql`WHERE program_studi_id = ${filters.programId}`
      : sql`WHERE false`;

    const [row] = await transaction.execute<OptionsRow>(sql`
      SELECT
        coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', id,
            'startYear', tahun_mulai,
            'endYear', tahun_selesai,
            'term', semester,
            'active', is_active,
            'createdAt', created_at,
            'updatedAt', updated_at
          ) ORDER BY tahun_mulai DESC,
            CASE WHEN semester = 'Ganjil' THEN 0 ELSE 1 END,
            id ASC)
          FROM academic.tahun_ajaran
          WHERE is_active = true
        ), '[]'::jsonb) AS semesters,
        coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', id,
            'code', kode,
            'name', nama,
            'level', jenjang,
            'defaultCapacity', kapasitas_default,
            'createdAt', created_at,
            'updatedAt', updated_at
          ) ORDER BY kode ASC, id ASC)
          FROM academic.program_studi
        ), '[]'::jsonb) AS programs,
        coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', id,
            'code', kode,
            'name', nama,
            'programId', program_studi_id,
            'createdAt', created_at,
            'updatedAt', updated_at
          ) ORDER BY kode ASC, id ASC)
          FROM academic.mata_kuliah
          ${courseFilter}
        ), '[]'::jsonb) AS courses,
        ${selectedProgramExists} AS "selectedProgramExists"
    `);

    if (!row) throw new CourseRepositoryError("INTERNAL_ERROR");

    if (!row.selectedProgramExists) throw new CourseRepositoryError("NOT_FOUND");

    return {
      semesters: z.array(semesterDtoSchema).parse(row.semesters),
      programs: z.array(programDtoSchema).parse(row.programs),
      courses: z.array(courseDtoSchema).parse(row.courses),
    };
  });
}
