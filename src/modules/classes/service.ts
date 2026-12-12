import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { z } from "zod";
import {
  assignmentTargetSchema,
  addStudentsSchema,
  classChangesSchema,
  classFiltersSchema,
  classInputSchema,
  classPickerFiltersSchema,
  lecturerIdsInputSchema,
  pjmkInputSchema,
  removeStudentSchema,
  rosterClassIdSchema,
} from "./schemas";
import { ClassesRepositoryError } from "./repository";
import type { ClassesRepository } from "./repository";
import type {
  ClassChanges,
  ClassContext,
  ClassDocumentSnapshot,
  ClassFilters,
  ClassInput,
  ClassPickerFilters,
  ClassPickerOptions,
  ClassRecord,
  ClassesService,
  ActiveRoster,
  RosterSnapshot,
  UUID,
} from "./types";
import type { Page } from "@/modules/shared";

const classIdSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
});

const repositoryErrorMessages: Record<ClassesRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas atau data master yang dipilih tidak ditemukan.",
  SEMESTER_INACTIVE: "Semester yang dipilih sudah tidak aktif. Aktifkan semester terlebih dahulu.",
  CONFLICT: "Dosen sudah memiliki peran yang sama pada kelas ini.",
  VALIDATION_ERROR: "Periksa kembali data kelas dan kesesuaian Program Studi dengan Mata Kuliah.",
  STUDENT_ALREADY_ENROLLED: "Mahasiswa terpilih sudah terdaftar di kelas. Muat ulang roster.",
  INVALID_TRANSITION: "Mahasiswa sudah tidak aktif sebagai peserta kelas.",
  DEPENDENCY_UNAVAILABLE: "Data kelas belum dapat dimuat. Coba lagi.",
  INTERNAL_ERROR: "Data kelas belum dapat diproses. Coba lagi.",
};

const assignmentErrorMessages: Record<ClassesRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas, dosen, atau penugasan tidak ditemukan.",
  SEMESTER_INACTIVE: "Semester yang dipilih sudah tidak aktif. Aktifkan semester terlebih dahulu.",
  INVALID_TRANSITION: "Dosen nonaktif tidak dapat ditugaskan.",
  CONFLICT: "Dosen sudah memiliki peran yang sama pada kelas ini.",
  VALIDATION_ERROR: "Periksa kembali dosen dan penugasan yang dipilih.",
  STUDENT_ALREADY_ENROLLED: "Mahasiswa terpilih sudah terdaftar di kelas. Muat ulang roster.",
  DEPENDENCY_UNAVAILABLE: "Penugasan dosen belum dapat dimuat. Coba lagi.",
  INTERNAL_ERROR: "Penugasan dosen belum dapat diproses. Coba lagi.",
};

export function createClassesService<TTransaction>(
  repository: ClassesRepository<TTransaction>,
): ClassesService<TTransaction> {
  async function run<T>(
    operation: () => Promise<T>,
    errorMessages: Record<ClassesRepositoryError["code"], string> = repositoryErrorMessages,
  ): Promise<Result<T>> {
    try {
      return success(await operation());
    } catch (error) {
      if (error instanceof ClassesRepositoryError) {
        const message = errorMessages[error.code];

        if (error.issue) {
          return {
            ok: false,
            error: { code: error.code, message, issues: [error.issue] },
          };
        }

        return failure(error.code, message);
      }

      return failure("INTERNAL_ERROR", repositoryErrorMessages.INTERNAL_ERROR);
    }
  }

  function invalid<T>(error: z.ZodError): Result<T> {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali informasi kelas yang diisi.",
        issues: error.issues.map((issue) => ({
          field: issue.path.map(String).join(".") || "input",
          message: issue.message,
        })),
      },
    };
  }

  return {
    async createClass(actor: Administrator, input: ClassInput): Promise<Result<ClassRecord>> {
      const parsed = classInputSchema.safeParse(input);

      if (!parsed.success) return invalid(parsed.error);

      return run(() => repository.createClass(actor.id, parsed.data));
    },
    async updateClassInfo(
      actor: Administrator,
      classId: UUID,
      changes: ClassChanges,
    ): Promise<Result<ClassRecord>> {
      const parsedId = classIdSchema.safeParse({ classId });

      if (!parsedId.success) return invalid(parsedId.error);

      const parsedChanges = classChangesSchema.safeParse(changes);

      if (!parsedChanges.success) return invalid(parsedChanges.error);

      return run(() =>
        repository.updateClassInfo(actor.id, parsedId.data.classId, parsedChanges.data),
      );
    },
    async listClasses(
      actor: Administrator,
      filters?: ClassFilters,
    ): Promise<Result<Page<ClassContext>>> {
      const parsed = classFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<Page<ClassContext>>(parsed.error);

      return run(() => repository.listClasses(actor.id, parsed.data));
    },
    async listClassPickerOptions(
      actor: Administrator,
      filters: ClassPickerFilters,
    ): Promise<Result<ClassPickerOptions>> {
      const parsed = classPickerFiltersSchema.safeParse(filters);

      if (!parsed.success) return invalid<ClassPickerOptions>(parsed.error);

      return run(() => repository.listClassPickerOptions(actor.id, parsed.data));
    },
    async getClassContext(actor: Administrator, classId: UUID): Promise<Result<ClassContext>> {
      const parsedId = classIdSchema.safeParse({ classId });

      if (!parsedId.success) return invalid<ClassContext>(parsedId.error);

      return run(() => repository.getClassContext(actor.id, parsedId.data.classId));
    },
    async getClassDocumentSnapshot(
      actor: Administrator,
      classId: UUID,
    ): Promise<Result<ClassDocumentSnapshot>> {
      const parsedId = rosterClassIdSchema.safeParse({ classId });

      if (!parsedId.success) return invalid<ClassDocumentSnapshot>(parsedId.error);

      return run(() => repository.getClassDocumentSnapshot(actor.id, parsedId.data.classId));
    },
    async setPjmk(
      actor: Administrator,
      classId: UUID,
      lecturerId: UUID,
    ): Promise<Result<ClassContext>> {
      const parsed = pjmkInputSchema.safeParse({ classId, lecturerId });

      if (!parsed.success) return invalid(parsed.error);

      return run(
        () => repository.setPjmk(actor.id, parsed.data.classId, parsed.data.lecturerId),
        assignmentErrorMessages,
      );
    },
    async addLecturers(
      actor: Administrator,
      classId: UUID,
      lecturerIds: UUID[],
    ): Promise<Result<ClassContext>> {
      const parsed = lecturerIdsInputSchema.safeParse({ classId, lecturerIds });

      if (!parsed.success) return invalid(parsed.error);

      return run(
        () => repository.addLecturers(actor.id, parsed.data.classId, parsed.data.lecturerIds),
        assignmentErrorMessages,
      );
    },
    async removeAssignment(
      actor: Administrator,
      classId: UUID,
      assignmentId: UUID,
    ): Promise<Result<ClassContext>> {
      const parsed = assignmentTargetSchema.safeParse({ classId, assignmentId });

      if (!parsed.success) return invalid(parsed.error);

      return run(
        () => repository.removeAssignment(actor.id, parsed.data.classId, parsed.data.assignmentId),
        {
          ...assignmentErrorMessages,
          INVALID_TRANSITION: "Hapus hanya tersedia untuk Dosen Pengampu.",
        },
      );
    },
    async listActiveRoster(actor: Administrator, classId: UUID): Promise<Result<ActiveRoster>> {
      const parsedId = rosterClassIdSchema.safeParse({ classId });

      if (!parsedId.success) return invalid<ActiveRoster>(parsedId.error);

      return run(() => repository.listActiveRoster(actor.id, parsedId.data.classId));
    },
    async countClassesInActiveSemesters(actor: Administrator): Promise<Result<number>> {
      return run(async () => {
        const count = await repository.countClassesInActiveSemesters(actor.id);

        return z.number().int().nonnegative().parse(count);
      });
    },
    async lockRosterForGradeWrite(
      actor: Administrator,
      classId: UUID,
      transaction: TTransaction,
    ): Promise<Result<RosterSnapshot>> {
      const parsedId = rosterClassIdSchema.safeParse({ classId });

      if (!parsedId.success) return invalid<RosterSnapshot>(parsedId.error);

      return run(() =>
        repository.lockRosterForGradeWrite(actor.id, parsedId.data.classId, transaction),
      );
    },
    async addStudents(
      actor: Administrator,
      classId: UUID,
      studentIds: UUID[],
    ): Promise<Result<ActiveRoster>> {
      const parsed = addStudentsSchema.safeParse({ classId, studentIds });

      if (!parsed.success) return invalid<ActiveRoster>(parsed.error);

      return run(() =>
        repository.addStudents(actor.id, parsed.data.classId, parsed.data.studentIds),
      );
    },
    async removeStudent(
      actor: Administrator,
      classId: UUID,
      studentId: UUID,
    ): Promise<Result<ActiveRoster>> {
      const parsed = removeStudentSchema.safeParse({ classId, studentId });

      if (!parsed.success) return invalid<ActiveRoster>(parsed.error);

      return run(() =>
        repository.removeStudent(actor.id, parsed.data.classId, parsed.data.studentId),
      );
    },
  };
}
