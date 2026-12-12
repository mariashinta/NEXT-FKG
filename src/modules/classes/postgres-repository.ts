import "server-only";
import { eq } from "drizzle-orm";
import { asAdministrator } from "./postgres-repository-common";
import {
  addLecturers as addClassLecturers,
  removeAssignment as removeClassAssignment,
  setPjmk as setClassPjmk,
} from "./postgres-assignment-repository";
import type { DatabaseTransaction } from "@/server/db/database";
import { kelas, mataKuliah, programStudi, tahunAjaran } from "@/server/db/schema";
import { classRecordSchema } from "./schemas";
import { ClassesRepositoryError } from "./repository";
import { makeClassName } from "./class-name";
import { isCourseInProgram } from "./class-rules";
import type { ClassesRepository } from "./repository";
import { listClassPickerOptions } from "./postgres-class-picker-read";
import {
  listClassContexts,
  readClassContext,
  readClassContextInTransaction,
  readClassDocumentSnapshot,
} from "./postgres-read-repository";
import {
  listActiveSemesterClasses,
  listActiveSemesterClassesInTransaction,
} from "./postgres-active-semester-read";
import {
  countPostgresClassesInActiveSemesters,
  countPostgresClassesInActiveSemestersInTransaction,
} from "./postgres-dashboard-read";
import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassDocumentSnapshot,
  ClassFilterData,
  ClassInput,
  ClassPickerFilterData,
  ClassPickerOptions,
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

  listClassPickerOptions(
    actorId: UUID,
    filters: ClassPickerFilterData,
  ): Promise<ClassPickerOptions> {
    return listClassPickerOptions(actorId, filters);
  }

  listActiveSemesterClasses(actorId: UUID, limit: number): Promise<ClassContext[]> {
    return listActiveSemesterClasses(actorId, limit);
  }

  listActiveSemesterClassesInTransaction(
    actorId: UUID,
    limit: number,
    transaction: DatabaseTransaction,
  ): Promise<ClassContext[]> {
    return listActiveSemesterClassesInTransaction(actorId, limit, transaction);
  }

  getClassContext(actorId: UUID, classId: UUID): Promise<ClassContext> {
    return readClassContext(actorId, classId);
  }

  async getClassContextInTransaction(
    actorId: UUID,
    classId: UUID,
    transaction: DatabaseTransaction,
  ): Promise<ClassContext> {
    await assertTransactionActor(transaction, actorId);

    try {
      return await readClassContextInTransaction(transaction, classId);
    } catch (cause) {
      if (cause instanceof ClassesRepositoryError) throw cause;

      throw new ClassesRepositoryError("INTERNAL_ERROR");
    }
  }

  getClassDocumentSnapshot(actorId: UUID, classId: UUID): Promise<ClassDocumentSnapshot> {
    return readClassDocumentSnapshot(actorId, classId);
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

  setPjmk(actorId: UUID, classId: UUID, lecturerId: UUID): Promise<ClassContext> {
    return setClassPjmk(actorId, classId, lecturerId);
  }

  addLecturers(actorId: UUID, classId: UUID, lecturerIds: UUID[]): Promise<ClassContext> {
    return addClassLecturers(actorId, classId, lecturerIds);
  }

  removeAssignment(actorId: UUID, classId: UUID, assignmentId: UUID): Promise<ClassContext> {
    return removeClassAssignment(actorId, classId, assignmentId);
  }

  listActiveRoster(actorId: UUID, classId: UUID): Promise<ActiveRoster> {
    return asAdministrator(actorId, (transaction) => listActiveRoster(transaction, classId));
  }

  countClassesInActiveSemesters(actorId: UUID): Promise<number> {
    return countPostgresClassesInActiveSemesters(actorId);
  }

  countClassesInActiveSemestersInTransaction(
    actorId: UUID,
    transaction: DatabaseTransaction,
  ): Promise<number> {
    return countPostgresClassesInActiveSemestersInTransaction(actorId, transaction);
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
