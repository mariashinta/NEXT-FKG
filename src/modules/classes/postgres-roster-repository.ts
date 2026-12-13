import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { kelas, kelasMahasiswa, mahasiswa, programStudi } from "@/server/db/schema";
import { activeRosterSchema, rosterMemberSchema, rosterSnapshotSchema } from "./schemas";
import { ClassesRepositoryError } from "./repository";
import type { ActiveRoster, RosterMember, RosterSnapshot, UUID } from "./types";

type ActiveRosterRow = {
  classId: UUID;
  rosterVersion: number;
  studentId: UUID | null;
  nim: string | null;
  name: string | null;
  programName: string | null;
  cohortYear: number | null;
  status: string | null;
};

type CompleteRosterRow = {
  classId: UUID;
  rosterVersion: number;
  studentId: UUID;
  nim: string;
  name: string;
  programName: string;
  cohortYear: number;
  status: string;
};

function isRosterRowEmpty(row: ActiveRosterRow): boolean {
  return (
    row.studentId === null &&
    row.nim === null &&
    row.name === null &&
    row.programName === null &&
    row.cohortYear === null &&
    row.status === null
  );
}

function isCompleteRosterRow(row: ActiveRosterRow): row is CompleteRosterRow {
  return (
    row.studentId !== null &&
    row.nim !== null &&
    row.name !== null &&
    row.programName !== null &&
    row.cohortYear !== null &&
    row.status !== null
  );
}

function rosterMemberFromRow(row: ActiveRosterRow): RosterMember | null {
  if (isRosterRowEmpty(row)) return null;

  if (!isCompleteRosterRow(row)) throw new ClassesRepositoryError("INTERNAL_ERROR");

  return rosterMemberSchema.parse({
    studentId: row.studentId,
    nim: row.nim,
    name: row.name,
    programName: row.programName,
    cohortYear: row.cohortYear,
    status: row.status,
  });
}

async function readActiveRoster(
  transaction: DatabaseTransaction,
  classId: UUID,
): Promise<ActiveRoster> {
  const rows = await transaction
    .select({
      classId: kelas.id,
      rosterVersion: kelas.rosterVersion,
      studentId: mahasiswa.id,
      nim: mahasiswa.nim,
      name: mahasiswa.nama,
      programName: programStudi.nama,
      cohortYear: mahasiswa.angkatan,
      status: mahasiswa.status,
    })
    .from(kelas)
    .leftJoin(
      kelasMahasiswa,
      and(eq(kelasMahasiswa.kelasId, kelas.id), eq(kelasMahasiswa.isActive, true)),
    )
    .leftJoin(mahasiswa, eq(mahasiswa.id, kelasMahasiswa.mahasiswaId))
    .leftJoin(programStudi, eq(programStudi.id, mahasiswa.programStudiId))
    .where(eq(kelas.id, classId))
    .orderBy(asc(mahasiswa.nim), asc(mahasiswa.id));

  const first = rows[0];

  if (!first) throw new ClassesRepositoryError("NOT_FOUND");

  const students = rows.flatMap((row: ActiveRosterRow) => {
    const member = rosterMemberFromRow(row);

    return member ? [member] : [];
  });

  return activeRosterSchema.parse({
    classId: first.classId,
    rosterVersion: first.rosterVersion,
    students,
  });
}

async function lockClass(transaction: DatabaseTransaction, classId: UUID): Promise<void> {
  const [record] = await transaction
    .select({ id: kelas.id })
    .from(kelas)
    .where(eq(kelas.id, classId))
    .for("update");

  if (!record) throw new ClassesRepositoryError("NOT_FOUND");
}

async function bumpRosterVersion(transaction: DatabaseTransaction, classId: UUID): Promise<void> {
  const [updated] = await transaction
    .update(kelas)
    .set({ rosterVersion: sql`${kelas.rosterVersion} + 1`, updatedAt: new Date() })
    .where(eq(kelas.id, classId))
    .returning({ id: kelas.id });

  if (!updated) throw new ClassesRepositoryError("NOT_FOUND");
}

export async function listActiveRoster(
  transaction: DatabaseTransaction,
  classId: UUID,
): Promise<ActiveRoster> {
  return readActiveRoster(transaction, classId);
}

export async function lockRosterForGradeWrite(
  transaction: DatabaseTransaction,
  classId: UUID,
): Promise<RosterSnapshot> {
  await lockClass(transaction, classId);
  const roster = await readActiveRoster(transaction, classId);

  return rosterSnapshotSchema.parse({
    rosterVersion: roster.rosterVersion,
    studentIds: roster.students.map((student) => student.studentId),
  });
}

export async function addStudents(
  transaction: DatabaseTransaction,
  classId: UUID,
  studentIds: UUID[],
): Promise<ActiveRoster> {
  await lockClass(transaction, classId);

  const foundStudents = await transaction
    .select({ id: mahasiswa.id })
    .from(mahasiswa)
    .where(inArray(mahasiswa.id, studentIds))
    .for("key share");

  if (foundStudents.length !== studentIds.length) throw new ClassesRepositoryError("NOT_FOUND");

  const memberships = await transaction
    .select({ isActive: kelasMahasiswa.isActive })
    .from(kelasMahasiswa)
    .where(
      and(eq(kelasMahasiswa.kelasId, classId), inArray(kelasMahasiswa.mahasiswaId, studentIds)),
    );

  if (memberships.some((membership) => membership.isActive)) {
    throw new ClassesRepositoryError("STUDENT_ALREADY_ENROLLED");
  }

  await transaction
    .insert(kelasMahasiswa)
    .values(studentIds.map((studentId) => ({ kelasId: classId, mahasiswaId: studentId })))
    .onConflictDoUpdate({
      target: [kelasMahasiswa.kelasId, kelasMahasiswa.mahasiswaId],
      set: { isActive: true, updatedAt: new Date() },
    });

  await bumpRosterVersion(transaction, classId);

  return readActiveRoster(transaction, classId);
}

export async function removeStudent(
  transaction: DatabaseTransaction,
  classId: UUID,
  studentId: UUID,
): Promise<ActiveRoster> {
  await lockClass(transaction, classId);

  const [membership] = await transaction
    .select({ id: kelasMahasiswa.id, isActive: kelasMahasiswa.isActive })
    .from(kelasMahasiswa)
    .where(and(eq(kelasMahasiswa.kelasId, classId), eq(kelasMahasiswa.mahasiswaId, studentId)))
    .for("update");

  if (!membership) throw new ClassesRepositoryError("NOT_FOUND");

  if (!membership.isActive) throw new ClassesRepositoryError("INVALID_TRANSITION");

  await transaction
    .update(kelasMahasiswa)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(kelasMahasiswa.id, membership.id));

  await bumpRosterVersion(transaction, classId);

  return readActiveRoster(transaction, classId);
}

export async function assertTransactionActor(
  transaction: DatabaseTransaction,
  actorId: UUID,
): Promise<void> {
  const rows = await transaction.execute<{ actorId: UUID | null }>(sql`
    SELECT NULLIF(current_setting('app.user_id', true), '')::text AS "actorId"
  `);

  if (rows[0]?.actorId?.toLowerCase() !== actorId.toLowerCase()) {
    throw new ClassesRepositoryError("INTERNAL_ERROR");
  }
}
