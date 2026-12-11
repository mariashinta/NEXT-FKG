import "server-only";
import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { isIdentityRlsContextActive } from "@/server/db/identity-context";
import { asAdministrator, mapClassesDatabaseError } from "./postgres-repository-common";
import { listActiveRoster } from "./postgres-roster-repository";
import { classContextSchema } from "./schemas";
import { ClassesRepositoryError } from "./repository";
import type { ClassContext, ClassDocumentSnapshot, ClassFilterData, UUID } from "./types";
import type { Page } from "@/modules/shared";

export type ClassContextRow = {
  total: number;
  id: UUID | null;
  semesterId: UUID | null;
  programId: UUID | null;
  courseId: UUID | null;
  cohortYear: number | null;
  name: string | null;
  rosterVersion: number | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
  semesterStartYear: number | null;
  semesterEndYear: number | null;
  semesterTerm: string | null;
  semesterActive: boolean | null;
  programCode: string | null;
  programName: string | null;
  programLevel: string | null;
  courseCode: string | null;
  courseName: string | null;
  assignmentId: UUID | null;
  assignmentRole: string | null;
  lecturerId: UUID | null;
  lecturerNip: string | null;
  lecturerName: string | null;
  lecturerDepartment: string | null;
  activeStudentCount: number;
};

function internalError(): ClassesRepositoryError {
  return new ClassesRepositoryError("INTERNAL_ERROR");
}

function required<T>(value: T | null): T {
  if (value === null) throw internalError();

  return value;
}

function toDateTime(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();

  if (value === null) throw internalError();

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) throw internalError();

  return date.toISOString();
}

export function baseContext(row: ClassContextRow): ClassContext {
  return classContextSchema.parse({
    id: required(row.id),
    semesterId: required(row.semesterId),
    programId: required(row.programId),
    courseId: required(row.courseId),
    cohortYear: required(row.cohortYear),
    name: required(row.name),
    rosterVersion: required(row.rosterVersion),
    createdAt: toDateTime(row.createdAt),
    updatedAt: toDateTime(row.updatedAt),
    semester: {
      id: required(row.semesterId),
      startYear: required(row.semesterStartYear),
      endYear: required(row.semesterEndYear),
      term: required(row.semesterTerm),
      active: required(row.semesterActive),
    },
    program: {
      id: required(row.programId),
      code: required(row.programCode),
      name: required(row.programName),
      level: required(row.programLevel),
    },
    course: {
      id: required(row.courseId),
      code: required(row.courseCode),
      name: required(row.courseName),
    },
    pjmk: null,
    lecturers: [],
    activeStudentCount: row.activeStudentCount,
  });
}

export function addAssignment(context: ClassContext, row: ClassContextRow): void {
  if (row.assignmentId === null) return;

  const assigned = {
    assignmentId: row.assignmentId,
    lecturer: {
      id: required(row.lecturerId),
      nip: required(row.lecturerNip),
      name: required(row.lecturerName),
      department: required(row.lecturerDepartment),
    },
  };

  if (row.assignmentRole === "pjmk") {
    if (context.pjmk !== null) throw internalError();

    context.pjmk = assigned;

    return;
  }

  if (row.assignmentRole === "pengampu") {
    context.lecturers.push(assigned);

    return;
  }

  throw internalError();
}

async function readPage(
  transaction: DatabaseTransaction,
  filters: ClassFilterData,
  classId?: UUID,
): Promise<Page<ClassContext>> {
  const semesterId = filters.semesterId ?? null;
  const programId = filters.programId ?? null;

  const rows = await transaction.execute<ClassContextRow>(sql`
    WITH filtered AS MATERIALIZED (
      SELECT id, mata_kuliah_id, tahun_ajaran_id, program_studi_id,
        tahun_angkatan, nama_kelas, roster_version, created_at, updated_at
      FROM academic.kelas
      WHERE (${semesterId}::uuid IS NULL OR tahun_ajaran_id = ${semesterId}::uuid)
        AND (${programId}::uuid IS NULL OR program_studi_id = ${programId}::uuid)
        AND (${classId ?? null}::uuid IS NULL OR id = ${classId ?? null}::uuid)
    ),
    totals AS (SELECT count(*)::int AS total FROM filtered),
    page AS (
      SELECT * FROM filtered
      ORDER BY nama_kelas ASC, id ASC
      LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}
    )
    SELECT
      totals.total,
      page.id,
      page.tahun_ajaran_id AS "semesterId",
      page.program_studi_id AS "programId",
      page.mata_kuliah_id AS "courseId",
      page.tahun_angkatan AS "cohortYear",
      page.nama_kelas AS name,
      page.roster_version AS "rosterVersion",
      page.created_at AS "createdAt",
      page.updated_at AS "updatedAt",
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
    FROM totals
    LEFT JOIN page ON true
    LEFT JOIN academic.tahun_ajaran AS semester ON semester.id = page.tahun_ajaran_id
    LEFT JOIN academic.program_studi AS program ON program.id = page.program_studi_id
    LEFT JOIN academic.mata_kuliah AS course ON course.id = page.mata_kuliah_id
    LEFT JOIN academic.kelas_dosen AS assignment ON assignment.kelas_id = page.id
    LEFT JOIN academic.dosen AS lecturer ON lecturer.id = assignment.dosen_id
    LEFT JOIN academic.kelas_mahasiswa AS membership
      ON membership.kelas_id = page.id AND membership.is_active = true
    GROUP BY
      totals.total, page.id, page.tahun_ajaran_id, page.program_studi_id,
      page.mata_kuliah_id, page.tahun_angkatan, page.nama_kelas, page.roster_version,
      page.created_at, page.updated_at, semester.tahun_mulai, semester.tahun_selesai,
      semester.semester, semester.is_active, program.kode, program.nama, program.jenjang,
      course.kode, course.nama, assignment.id, assignment.peran, lecturer.id,
      lecturer.nip, lecturer.nama, lecturer.departemen
    ORDER BY page.nama_kelas ASC NULLS LAST, page.id ASC NULLS LAST,
      lecturer.nip ASC NULLS LAST, assignment.id ASC NULLS LAST
  `);

  const total = rows[0]?.total;

  if (total === undefined) throw internalError();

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

  const items = [...contexts.values()].map((context) => classContextSchema.parse(context));

  return { items, page: filters.page, limit: filters.limit, total };
}

export function listClassContexts(
  actorId: UUID,
  filters: ClassFilterData,
): Promise<Page<ClassContext>> {
  return asAdministrator(actorId, (transaction) => readPage(transaction, filters));
}

export async function listClassContextsInTransaction(
  actorId: UUID,
  transaction: DatabaseTransaction,
  filters: ClassFilterData,
): Promise<Page<ClassContext>> {
  try {
    if (!(await isIdentityRlsContextActive(transaction, actorId))) {
      throw new ClassesRepositoryError("INTERNAL_ERROR");
    }

    return await readPage(transaction, filters);
  } catch (cause) {
    throw mapClassesDatabaseError(cause);
  }
}

export function readClassContext(actorId: UUID, classId: UUID): Promise<ClassContext> {
  return asAdministrator(actorId, (transaction) =>
    readClassContextInTransaction(transaction, classId),
  );
}

export async function readClassContextInTransaction(
  transaction: DatabaseTransaction,
  classId: UUID,
): Promise<ClassContext> {
  const page = await readPage(transaction, { page: 1, limit: 1 }, classId);
  const context = page.items[0];

  if (!context) throw new ClassesRepositoryError("NOT_FOUND");

  return context;
}

export function readClassDocumentSnapshot(
  actorId: UUID,
  classId: UUID,
): Promise<ClassDocumentSnapshot> {
  return asAdministrator(
    actorId,
    async (transaction) => {
      const context = await readClassContextInTransaction(transaction, classId);
      const roster = await listActiveRoster(transaction, classId);

      return { context, roster };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
