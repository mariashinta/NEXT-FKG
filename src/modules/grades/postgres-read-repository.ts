import "server-only";
import { sql } from "drizzle-orm";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { gradeSheetSchema, statusNilaiSchema, storedGradeSchema } from "./schemas";
import { GradesRepositoryError } from "./repository";
import type { GradeSheetRepository } from "./types";
import type { UUID } from "@/modules/master-data";

type GradeSheetRow = {
  rosterVersion: number | null;
  studentId: UUID | null;
  nim: string | null;
  name: string | null;
  method: string | null;
  numericGrade: string | number | null;
  letterGrade: string | null;
  revision: number | null;
  statusNilai: string | null;
};

function internalError(): GradesRepositoryError {
  return new GradesRepositoryError("INTERNAL_ERROR");
}

function required<T>(value: T | null): T {
  if (value === null) throw internalError();

  return value;
}

function storedGrade(row: GradeSheetRow) {
  if (row.method === null) {
    if (row.numericGrade !== null || row.letterGrade !== null || row.revision !== null) {
      throw internalError();
    }

    return null;
  }

  const letterGrade = required(row.letterGrade);
  const revision = required(row.revision);

  if (row.method === "angka") {
    return storedGradeSchema.parse({
      method: row.method,
      numericGrade: Number(required(row.numericGrade)),
      letterGrade,
      revision,
    });
  }

  if (row.method === "huruf") {
    if (row.numericGrade !== null) throw internalError();

    return storedGradeSchema.parse({
      method: row.method,
      numericGrade: null,
      letterGrade,
      revision,
    });
  }

  throw internalError();
}

async function readGradeSheet(
  transaction: DatabaseTransaction,
  classId: UUID,
): Promise<ReturnType<typeof gradeSheetSchema.parse>> {
  const rows = await transaction.execute<GradeSheetRow>(sql`
    SELECT
      class_record.roster_version AS "rosterVersion",
      student.id AS "studentId",
      student.nim,
      student.nama AS name,
      grade.metode_input AS method,
      grade.nilai_angka AS "numericGrade",
      grade.nilai_huruf AS "letterGrade",
      grade.revision,
      COALESCE(grade_status.status, 'belum_input') AS "statusNilai"
    FROM academic.kelas AS class_record
    LEFT JOIN academic.kelas_mahasiswa AS membership
      ON membership.kelas_id = class_record.id AND membership.is_active = true
    LEFT JOIN academic.mahasiswa AS student ON student.id = membership.mahasiswa_id
    LEFT JOIN academic.nilai AS grade
      ON grade.kelas_id = class_record.id AND grade.mahasiswa_id = student.id
    LEFT JOIN academic.nilai_status AS grade_status
      ON grade_status.kelas_id = class_record.id AND grade_status.mahasiswa_id = student.id
    WHERE class_record.id = ${classId}::uuid
    ORDER BY student.nim ASC NULLS LAST, student.id ASC NULLS LAST
  `);

  const first = rows[0];

  if (!first) throw new GradesRepositoryError("NOT_FOUND");

  const gradeRows = rows.flatMap((row) => {
    if (row.studentId === null) return [];

    return [
      {
        studentId: row.studentId,
        nim: required(row.nim),
        name: required(row.name),
        grade: storedGrade(row),
        statusNilai: statusNilaiSchema.parse(required(row.statusNilai)),
      },
    ];
  });

  return gradeSheetSchema.parse({
    classId,
    rosterVersion: required(first.rosterVersion),
    rows: gradeRows,
  });
}

export class PostgresGradeSheetRepository implements GradeSheetRepository {
  async getGradeSheet(actorId: UUID, classId: UUID) {
    try {
      return await withIdentityRlsContext(actorId, (transaction) =>
        readGradeSheet(transaction, classId),
      );
    } catch (error) {
      if (error instanceof GradesRepositoryError) throw error;

      throw internalError();
    }
  }

  async getGradeSheetInTransaction(actorId: UUID, classId: UUID, transaction: DatabaseTransaction) {
    try {
      const rows = await transaction.execute<{ actorId: UUID | null }>(sql`
        SELECT NULLIF(current_setting('app.user_id', true), '')::text AS "actorId"
      `);

      if (rows[0]?.actorId?.toLowerCase() !== actorId.toLowerCase()) {
        throw internalError();
      }

      return await readGradeSheet(transaction, classId);
    } catch (error) {
      if (error instanceof GradesRepositoryError) throw error;

      throw internalError();
    }
  }
}
