import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { z } from "zod";
import { classChangesSchema, classFiltersSchema, classInputSchema } from "./schemas";
import { ClassesRepositoryError } from "./repository";
import type { ClassesRepository } from "./repository";
import type {
  ClassChanges,
  ClassContext,
  ClassFilters,
  ClassInput,
  ClassRecord,
  ClassesService,
  UUID,
} from "./types";
import type { Page } from "@/modules/shared";

const classIdSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
});

const repositoryErrorMessages: Record<ClassesRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas atau data master yang dipilih tidak ditemukan.",
  SEMESTER_INACTIVE: "Semester yang dipilih sudah tidak aktif. Aktifkan semester terlebih dahulu.",
  VALIDATION_ERROR: "Periksa kembali data kelas dan kesesuaian Program Studi dengan Mata Kuliah.",
  INTERNAL_ERROR: "Data kelas belum dapat diproses. Coba lagi.",
};

export function createClassesService(repository: ClassesRepository): ClassesService {
  async function run<T>(operation: () => Promise<T>): Promise<Result<T>> {
    try {
      return success(await operation());
    } catch (error) {
      if (error instanceof ClassesRepositoryError) {
        const message = repositoryErrorMessages[error.code];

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
    async getClassContext(actor: Administrator, classId: UUID): Promise<Result<ClassContext>> {
      const parsedId = classIdSchema.safeParse({ classId });

      if (!parsedId.success) return invalid<ClassContext>(parsedId.error);

      return run(() => repository.getClassContext(actor.id, parsedId.data.classId));
    },
  };
}
