import "server-only";
import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { isIdentityRlsContextActive } from "@/server/db/identity-context";
import { asAdministrator, mapClassesDatabaseError } from "./postgres-repository-common";
import { addAssignment, baseContext, type ClassContextRow } from "./postgres-read-repository";
import { classContextSchema } from "./schemas";
import { ClassesRepositoryError } from "./repository";
import type { ClassContext, UUID } from "./types";

async function readActiveSemesterClasses(
  transaction: DatabaseTransaction,
  limit: number,
): Promise<ClassContext[]> {
  const rows = await transaction.execute<ClassContextRow>(sql`
    WITH selected_classes AS (
      SELECT kelas.*
      FROM academic.kelas
      INNER JOIN academic.tahun_ajaran AS semester ON semester.id = kelas.tahun_ajaran_id
      WHERE semester.is_active = true
      ORDER BY kelas.nama_kelas ASC, kelas.id ASC
      LIMIT ${limit}
    )
    SELECT
      0::int AS total,
      kelas.id,
      kelas.tahun_ajaran_id AS "semesterId",
      kelas.program_studi_id AS "programId",
      kelas.mata_kuliah_id AS "courseId",
      kelas.tahun_angkatan AS "cohortYear",
      kelas.nama_kelas AS name,
      kelas.roster_version AS "rosterVersion",
      kelas.created_at AS "createdAt",
      kelas.updated_at AS "updatedAt",
      semester.tahun_mulai AS "semesterStartYear",
      semester.tahun_selesai AS "semesterEndYear",
      semester.semester AS "semesterTerm",
      semester.is_active AS "semesterActive",
      program.kode AS "programCode",
      program.nama AS "programName",
      program.jenjang AS "programLevel",
      course.kode AS "courseCode",
      course.nama AS "courseName",
      assignment.id AS "assignmentId",
      assignment.peran AS "assignmentRole",
      lecturer.id AS "lecturerId",
      lecturer.nip AS "lecturerNip",
      lecturer.nama AS "lecturerName",
      lecturer.departemen AS "lecturerDepartment",
      count(DISTINCT membership.mahasiswa_id)::int AS "activeStudentCount"
    FROM selected_classes AS kelas
    INNER JOIN academic.tahun_ajaran AS semester ON semester.id = kelas.tahun_ajaran_id
    INNER JOIN academic.program_studi AS program ON program.id = kelas.program_studi_id
    INNER JOIN academic.mata_kuliah AS course ON course.id = kelas.mata_kuliah_id
    LEFT JOIN academic.kelas_dosen AS assignment ON assignment.kelas_id = kelas.id
    LEFT JOIN academic.dosen AS lecturer ON lecturer.id = assignment.dosen_id
    LEFT JOIN academic.kelas_mahasiswa AS membership
      ON membership.kelas_id = kelas.id AND membership.is_active = true
    GROUP BY
      kelas.id, kelas.tahun_ajaran_id, kelas.program_studi_id,
      kelas.mata_kuliah_id, kelas.tahun_angkatan, kelas.nama_kelas,
      kelas.roster_version, kelas.created_at, kelas.updated_at,
      semester.tahun_mulai, semester.tahun_selesai, semester.semester,
      semester.is_active, program.kode, program.nama, program.jenjang,
      course.kode, course.nama, assignment.id, assignment.peran,
      lecturer.id, lecturer.nip, lecturer.nama, lecturer.departemen
    ORDER BY kelas.nama_kelas ASC, kelas.id ASC,
      lecturer.nip ASC NULLS LAST, assignment.id ASC NULLS LAST
  `);

  const contexts = new Map<UUID, ClassContext>();

  for (const row of rows) {
    if (row.id === null) continue;

    let context = contexts.get(row.id);

    if (!context) {
      context = baseContext(row);
      contexts.set(row.id, context);
    }

    addAssignment(context, row);
  }

  return [...contexts.values()].map((context) => classContextSchema.parse(context));
}

export async function listActiveSemesterClassesInTransaction(
  actorId: UUID,
  limit: number,
  transaction: DatabaseTransaction,
): Promise<ClassContext[]> {
  try {
    if (!(await isIdentityRlsContextActive(transaction, actorId))) {
      throw new ClassesRepositoryError("INTERNAL_ERROR");
    }

    return await readActiveSemesterClasses(transaction, limit);
  } catch (cause) {
    throw mapClassesDatabaseError(cause);
  }
}

export function listActiveSemesterClasses(actorId: UUID, limit: number): Promise<ClassContext[]> {
  return asAdministrator(actorId, (transaction) => readActiveSemesterClasses(transaction, limit));
}
