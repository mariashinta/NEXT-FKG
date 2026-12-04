import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Page, Result } from "@/modules/shared";
import { z } from "zod";
import { eligibleStudentFiltersSchema } from "./eligible-student-schemas";
import { studentChangesSchema, studentFiltersSchema, studentInputSchema } from "./schemas";
import type { EligibleStudentFilters, StudentDto, UUID } from "./types";
import type {
  StudentChanges,
  StudentFilters,
  StudentInput,
  StudentRepository,
} from "./student-repository";
import { StudentRepositoryError } from "./student-repository";

export type StudentService = {
  list(actor: Administrator, filters?: StudentFilters): Promise<Result<Page<StudentDto>>>;
  eligibleStudents(
    actor: Administrator,
    filters: EligibleStudentFilters,
  ): Promise<Result<Page<StudentDto>>>;
  get(actor: Administrator, id: UUID): Promise<Result<StudentDto>>;
  create(actor: Administrator, input: StudentInput): Promise<Result<StudentDto>>;
  update(actor: Administrator, id: UUID, changes: StudentChanges): Promise<Result<StudentDto>>;
  remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>;
};

export function createStudentService(repository: StudentRepository): StudentService {
  async function run<T>(operation: () => Promise<T>): Promise<Result<T>> {
    try {
      return success(await operation());
    } catch (error) {
      if (error instanceof StudentRepositoryError) {
        const messages = {
          NOT_FOUND: "Mahasiswa tidak ditemukan.",
          CONFLICT: "NIM harus unik. Gunakan NIM yang belum terdaftar.",
          MASTER_IN_USE: "Mahasiswa masih tercatat pada riwayat kelas dan tidak dapat dihapus.",
          INVALID_PROGRAM: "Program studi yang dipilih tidak tersedia.",
          INTERNAL_ERROR: "Data mahasiswa belum dapat diproses. Coba lagi.",
        };

        if (error.code === "INVALID_PROGRAM") {
          return {
            ok: false,
            error: {
              code: "VALIDATION_ERROR",
              message: messages.INVALID_PROGRAM,
              issues: [{ field: "programId", message: messages.INVALID_PROGRAM }],
            },
          };
        }

        return failure(error.code, messages[error.code]);
      }

      return failure("INTERNAL_ERROR", "Data mahasiswa belum dapat diproses. Coba lagi.");
    }
  }

  function invalid<T>(error: z.ZodError): Result<T> {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali data yang diisi.",
        issues: error.issues.map((issue) => ({
          field: issue.path.map(String).join(".") || "input",
          message: issue.message,
        })),
      },
    };
  }

  return {
    async list(actor, filters) {
      const parsed = studentFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<Page<StudentDto>>(parsed.error);

      return run(() => repository.list(actor.id, parsed.data));
    },
    async eligibleStudents(actor, filters) {
      const parsed = eligibleStudentFiltersSchema.safeParse(filters);

      if (!parsed.success) return invalid<Page<StudentDto>>(parsed.error);

      return run(() => repository.eligibleStudents(actor.id, parsed.data));
    },
    async get(actor, id) {
      const parsedId = z.uuid().safeParse(id);

      if (!parsedId.success) return invalid<StudentDto>(parsedId.error);

      return run(() => repository.get(actor.id, parsedId.data));
    },
    async create(actor, input) {
      const parsed = studentInputSchema.safeParse(input);

      if (!parsed.success) return invalid<StudentDto>(parsed.error);

      return run(() => repository.create(actor.id, parsed.data));
    },
    async update(actor, id, changes) {
      const parsedId = z.uuid().safeParse(id);

      if (!parsedId.success) return invalid<StudentDto>(parsedId.error);

      const parsedChanges = studentChangesSchema.safeParse(changes);

      if (!parsedChanges.success) return invalid<StudentDto>(parsedChanges.error);

      return run(() => repository.update(actor.id, parsedId.data, parsedChanges.data));
    },
    async remove(actor, id) {
      const parsedId = z.uuid().safeParse(id);

      if (!parsedId.success) return invalid<{ id: UUID }>(parsedId.error);

      return run(() => repository.remove(actor.id, parsedId.data));
    },
  };
}
