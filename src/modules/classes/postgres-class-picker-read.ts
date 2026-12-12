import "server-only";
import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { asAdministrator } from "./postgres-repository-common";
import { ClassesRepositoryError } from "./repository";
import type {
  ClassPickerCourseOption,
  ClassPickerFilterData,
  ClassPickerOptions,
  ClassPickerProgramOption,
  UUID,
} from "./types";

type ClassPickerRow = {
  total: number;
  id: UUID | null;
  name: string | null;
  cohortYear: number | null;
  programId: UUID | null;
  courseId: UUID | null;
};

function internalError(): ClassesRepositoryError {
  return new ClassesRepositoryError("INTERNAL_ERROR");
}

function readPickerPrograms(
  transaction: DatabaseTransaction,
  semesterId: UUID,
): Promise<ClassPickerProgramOption[]> {
  return transaction.execute<ClassPickerProgramOption>(sql`
    SELECT program.id, program.kode AS code, program.nama AS name
    FROM academic.program_studi AS program
    WHERE EXISTS (
      SELECT 1
      FROM academic.kelas AS class
      WHERE class.program_studi_id = program.id
        AND class.tahun_ajaran_id = ${semesterId}::uuid
    )
    ORDER BY program.nama ASC, program.id ASC
  `);
}

function readPickerCourses(
  transaction: DatabaseTransaction,
  semesterId: UUID,
  programId: UUID | null,
): Promise<ClassPickerCourseOption[]> {
  return transaction.execute<ClassPickerCourseOption>(sql`
    SELECT course.id, course.kode AS code, course.nama AS name
    FROM academic.mata_kuliah AS course
    WHERE EXISTS (
      SELECT 1
      FROM academic.kelas AS class
      WHERE class.mata_kuliah_id = course.id
        AND class.tahun_ajaran_id = ${semesterId}::uuid
        AND (${programId}::uuid IS NULL OR class.program_studi_id = ${programId}::uuid)
    )
    ORDER BY course.nama ASC, course.id ASC
  `);
}

async function readPickerClasses(
  transaction: DatabaseTransaction,
  filters: ClassPickerFilterData,
): Promise<ClassPickerOptions["classes"]> {
  const programId = filters.programId ?? null;
  const courseId = filters.courseId ?? null;
  const query = filters.query ?? null;

  const rows = await transaction.execute<ClassPickerRow>(sql`
    WITH filtered AS MATERIALIZED (
      SELECT id, nama_kelas, tahun_angkatan, program_studi_id, mata_kuliah_id
      FROM academic.kelas
      WHERE tahun_ajaran_id = ${filters.semesterId}::uuid
        AND (${programId}::uuid IS NULL OR program_studi_id = ${programId}::uuid)
        AND (${courseId}::uuid IS NULL OR mata_kuliah_id = ${courseId}::uuid)
        AND (
          ${query}::text IS NULL
          OR strpos(lower(nama_kelas), lower(${query})) > 0
          OR strpos(tahun_angkatan::text, ${query}) > 0
        )
    ),
    totals AS (SELECT count(*)::int AS total FROM filtered),
    page AS (
      SELECT * FROM filtered
      ORDER BY nama_kelas ASC, id ASC
      LIMIT ${filters.limit}
    )
    SELECT
      totals.total,
      page.id,
      page.nama_kelas AS name,
      page.tahun_angkatan AS "cohortYear",
      page.program_studi_id AS "programId",
      page.mata_kuliah_id AS "courseId"
    FROM totals
    LEFT JOIN page ON true
    ORDER BY page.nama_kelas ASC NULLS LAST, page.id ASC NULLS LAST
  `);

  const total = rows[0]?.total;

  if (total === undefined) throw internalError();

  const items = rows.flatMap((row) => {
    if (
      row.id === null ||
      row.name === null ||
      row.cohortYear === null ||
      row.programId === null ||
      row.courseId === null
    ) {
      return [];
    }

    return [
      {
        id: row.id,
        name: row.name,
        cohortYear: row.cohortYear,
        programId: row.programId,
        courseId: row.courseId,
      },
    ];
  });

  return { items, total };
}

export function listClassPickerOptions(
  actorId: UUID,
  filters: ClassPickerFilterData,
): Promise<ClassPickerOptions> {
  return asAdministrator(
    actorId,
    async (transaction) => {
      const programs = await readPickerPrograms(transaction, filters.semesterId);

      const courses = await readPickerCourses(
        transaction,
        filters.semesterId,
        filters.programId ?? null,
      );

      const classes = await readPickerClasses(transaction, filters);

      const uniquePrograms = [...new Map(programs.map((row) => [row.id, row])).values()];
      const uniqueCourses = [...new Map(courses.map((row) => [row.id, row])).values()];

      return { programs: uniquePrograms, courses: uniqueCourses, classes };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
