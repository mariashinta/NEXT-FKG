import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { dosen, kelas, kelasDosen, mataKuliah, programStudi, tahunAjaran } from "@/server/db/schema";
import { classRecordSchema } from "./schemas";
import { ClassesRepositoryError } from "./repository";
import { makeClassName } from "./class-name";
import { isCourseInProgram } from "./class-rules";
import type { ClassesRepository } from "./repository";
import {
  listClassContexts,
  readClassContext,
  readClassContextInTransaction,
} from "./postgres-read-repository";
import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassFilterData,
  ClassInput,
  ClassRecord,
  RosterSnapshot,
  UUID,
} from "./types";
import type { Page } from "@/modules/shared";
import {
  addStudents as addRosterStudents,
  assertTransactionActor,
  listActiveRoster,
  lockRosterForGradeWrite,
  removeStudent as removeRosterStudent,
} from "./postgres-roster-repository";

type ProgramNameData = { id: UUID; code: string; level: "PPDGS" | "S2" | "S3" };

const databaseErrorEnvelopeSchema = z
  .object({ code: z.string().optional(), cause: z.unknown().optional() })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

function repositoryError(cause: unknown): ClassesRepositoryError {
  if (cause instanceof ClassesRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new ClassesRepositoryError("CONFLICT");

  return new ClassesRepositoryError("INTERNAL_ERROR");
}

function mapRecord(row: typeof kelas.$inferSelect): ClassRecord {
  return classRecordSchema.parse({
    id: row.id,
    semesterId: row.tahunAjaranId,
    programId: row.programStudiId,
    courseId: row.mataKuliahId,
    cohortYear: row.tahunAngkatan,
    name: row.namaKelas,
    rosterVersion: row.rosterVersion,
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
    throw repositoryError(cause);
  }
}

async function lockClass(transaction: DatabaseTransaction, classId: UUID): Promise<void> {
  const [record] = await transaction
    .select({ id: kelas.id })
    .from(kelas)
    .where(eq(kelas.id, classId))
    .for("update");

  if (!record) throw new ClassesRepositoryError("NOT_FOUND");
}

async function lockActiveLecturer(
  transaction: DatabaseTransaction,
  lecturerId: UUID,
): Promise<void> {
  const [lecturer] = await transaction
    .select({ active: dosen.isActive })
    .from(dosen)
    .where(eq(dosen.id, lecturerId))
    .for("update");

  if (!lecturer) throw new ClassesRepositoryError("NOT_FOUND");

  if (!lecturer.active) throw new ClassesRepositoryError("INVALID_TRANSITION");
}

async function requireProgramAndCourse(
  transaction: DatabaseTransaction,
  programId: UUID,
  courseId: UUID,
): Promise<ProgramNameData> {
  const [program] = await transaction
    .select({ id: programStudi.id, code: programStudi.kode, level: programStudi.jenjang })
    .from(programStudi)
    .where(eq(programStudi.id, programId))
    .for("update");

  if (!program) throw new ClassesRepositoryError("NOT_FOUND");

  const [course] = await transaction
    .select({ programId: mataKuliah.programStudiId })
    .from(mataKuliah)
    .where(eq(mataKuliah.id, courseId))
    .for("update");

  if (!course) throw new ClassesRepositoryError("NOT_FOUND");

  if (!isCourseInProgram(programId, course.programId)) {
    throw new ClassesRepositoryError("VALIDATION_ERROR", {
      field: "courseId",
      message: "Mata Kuliah harus berasal dari Program Studi yang dipilih.",
    });
  }

  return program;
}

function classUpdateValues(
  existing: { programId: UUID; courseId: UUID; cohortYear: number },
  changes: ClassChanges,
  program: ProgramNameData,
): Partial<typeof kelas.$inferInsert> {
  const cohortYear = changes.cohortYear ?? existing.cohortYear;
  const values: Partial<typeof kelas.$inferInsert> = { updatedAt: new Date() };

  if (changes.programId !== undefined) values.programStudiId = changes.programId;

  if (changes.courseId !== undefined) values.mataKuliahId = changes.courseId;

  if (changes.cohortYear !== undefined) values.tahunAngkatan = changes.cohortYear;

  if (changes.programId !== undefined || changes.cohortYear !== undefined) {
    values.namaKelas = makeClassName(program, cohortYear);
  }

  return values;
}

export class PostgresClassesRepository implements ClassesRepository<DatabaseTransaction> {
  listClasses(actorId: UUID, filters: ClassFilterData): Promise<Page<ClassContext>> {
    return listClassContexts(actorId, filters);
  }

  getClassContext(actorId: UUID, classId: UUID): Promise<ClassContext> {
    return readClassContext(actorId, classId);
  }

  async createClass(actorId: UUID, input: ClassInput): Promise<ClassRecord> {
    return asAdministrator(actorId, async (transaction) => {
      const [semester] = await transaction
        .select({ active: tahunAjaran.isActive })
        .from(tahunAjaran)
        .where(eq(tahunAjaran.id, input.semesterId))
        .for("update");

      if (!semester) throw new ClassesRepositoryError("NOT_FOUND");

      if (!semester.active) throw new ClassesRepositoryError("SEMESTER_INACTIVE");

      const program = await requireProgramAndCourse(transaction, input.programId, input.courseId);

      const [row] = await transaction
        .insert(kelas)
        .values({
          mataKuliahId: input.courseId,
          tahunAjaranId: input.semesterId,
          programStudiId: input.programId,
          tahunAngkatan: input.cohortYear,
          namaKelas: makeClassName(program, input.cohortYear),
        })
        .returning();

      if (!row) throw new ClassesRepositoryError("INTERNAL_ERROR");

      return mapRecord(row);
    });
  }

  async updateClassInfo(actorId: UUID, classId: UUID, changes: ClassChanges): Promise<ClassRecord> {
    return asAdministrator(actorId, async (transaction) => {
      const [existing] = await transaction
        .select({
          id: kelas.id,
          semesterId: kelas.tahunAjaranId,
          programId: kelas.programStudiId,
          courseId: kelas.mataKuliahId,
          cohortYear: kelas.tahunAngkatan,
        })
        .from(kelas)
        .where(eq(kelas.id, classId))
        .for("update");

      if (!existing) throw new ClassesRepositoryError("NOT_FOUND");

      const programId = changes.programId ?? existing.programId;
      const courseId = changes.courseId ?? existing.courseId;
      const program = await requireProgramAndCourse(transaction, programId, courseId);
      const values = classUpdateValues(existing, changes, program);

      const [row] = await transaction
        .update(kelas)
        .set(values)
        .where(eq(kelas.id, classId))
        .returning();

      if (!row) throw new ClassesRepositoryError("NOT_FOUND");

      return mapRecord(row);
    });
  }

  async setPjmk(actorId: UUID, classId: UUID, lecturerId: UUID): Promise<ClassContext> {
    return asAdministrator(actorId, async (transaction) => {
      await lockClass(transaction, classId);
      await lockActiveLecturer(transaction, lecturerId);

      const [existing] = await transaction
        .select({ id: kelasDosen.id, lecturerId: kelasDosen.dosenId })
        .from(kelasDosen)
        .where(and(eq(kelasDosen.kelasId, classId), eq(kelasDosen.peran, "pjmk")))
        .for("update");

      if (existing && existing.lecturerId !== lecturerId) {
        await transaction
          .update(kelasDosen)
          .set({ dosenId: lecturerId, updatedAt: new Date() })
          .where(eq(kelasDosen.id, existing.id));
      } else if (!existing) {
        await transaction.insert(kelasDosen).values({
          kelasId: classId,
          dosenId: lecturerId,
          peran: "pjmk",
        });
      }

      return readClassContextInTransaction(transaction, classId);
    });
  }

  async addLecturers(actorId: UUID, classId: UUID, lecturerIds: UUID[]): Promise<ClassContext> {
    return asAdministrator(actorId, async (transaction) => {
      await lockClass(transaction, classId);

      const lecturers = await transaction
        .select({ id: dosen.id, active: dosen.isActive })
        .from(dosen)
        .where(inArray(dosen.id, lecturerIds))
        .for("update");

      if (lecturers.length !== lecturerIds.length) {
        throw new ClassesRepositoryError("NOT_FOUND");
      }

      if (lecturers.some(({ active }) => !active)) {
        throw new ClassesRepositoryError("INVALID_TRANSITION");
      }

      const existing = await transaction
        .select({ lecturerId: kelasDosen.dosenId })
        .from(kelasDosen)
        .where(
          and(
            eq(kelasDosen.kelasId, classId),
            eq(kelasDosen.peran, "pengampu"),
            inArray(kelasDosen.dosenId, lecturerIds),
          ),
        )
        .for("update");

      if (existing.length > 0) throw new ClassesRepositoryError("CONFLICT");

      await transaction.insert(kelasDosen).values(
        lecturerIds.map((selectedId) => ({
          kelasId: classId,
          dosenId: selectedId,
          peran: "pengampu" as const,
        })),
      );

      return readClassContextInTransaction(transaction, classId);
    });
  }

  async removeAssignment(
    actorId: UUID,
    classId: UUID,
    assignmentId: UUID,
  ): Promise<ClassContext> {
    return asAdministrator(actorId, async (transaction) => {
      await lockClass(transaction, classId);

      const [assignment] = await transaction
        .select({ id: kelasDosen.id, role: kelasDosen.peran })
        .from(kelasDosen)
        .where(and(eq(kelasDosen.id, assignmentId), eq(kelasDosen.kelasId, classId)))
        .for("update");

      if (!assignment) throw new ClassesRepositoryError("NOT_FOUND");

      if (assignment.role !== "pengampu") {
        throw new ClassesRepositoryError("INVALID_TRANSITION", {
          field: "assignmentId",
          message: "Hapus hanya tersedia untuk Dosen Pengampu.",
        });
      }

      await transaction
        .delete(kelasDosen)
        .where(and(eq(kelasDosen.id, assignment.id), eq(kelasDosen.kelasId, classId)));

      return readClassContextInTransaction(transaction, classId);
    });
  }

  listActiveRoster(actorId: UUID, classId: UUID): Promise<ActiveRoster> {
    return asAdministrator(actorId, (transaction) => listActiveRoster(transaction, classId));
  }

  async lockRosterForGradeWrite(
    actorId: UUID,
    classId: UUID,
    transaction: DatabaseTransaction,
  ): Promise<RosterSnapshot> {
    await assertTransactionActor(transaction, actorId);

    return lockRosterForGradeWrite(transaction, classId);
  }

  addStudents(actorId: UUID, classId: UUID, studentIds: UUID[]): Promise<ActiveRoster> {
    return asAdministrator(actorId, (transaction) =>
      addRosterStudents(transaction, classId, studentIds),
    );
  }

  removeStudent(actorId: UUID, classId: UUID, studentId: UUID): Promise<ActiveRoster> {
    return asAdministrator(actorId, (transaction) =>
      removeRosterStudent(transaction, classId, studentId),
    );
  }
}
