import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Page, Result } from "@/modules/shared";
import { z } from "zod";
import { semesterChangesSchema, semesterFiltersSchema, semesterInputSchema } from "./schemas";
import type { SemesterChanges, SemesterFilters, SemesterInput } from "./schemas";
import { SemesterRepositoryError } from "./semester-repository";
import type { SemesterRepository } from "./semester-repository";
import type { SemesterDto, UUID } from "./types";

export type SemesterService = {
  list(actor: Administrator, filters?: SemesterFilters): Promise<Result<Page<SemesterDto>>>;
  get(actor: Administrator, id: UUID): Promise<Result<SemesterDto>>;
  create(actor: Administrator, input: SemesterInput): Promise<Result<SemesterDto>>;
  update(actor: Administrator, id: UUID, changes: SemesterChanges): Promise<Result<SemesterDto>>;
  remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>;
  setSemesterActive(actor: Administrator, id: UUID, active: boolean): Promise<Result<SemesterDto>>;
  activeSemesters(actor: Administrator): Promise<Result<SemesterDto[]>>;
};

const uuidSchema = z.uuid();
const activeSchema = z.boolean();

const errorMessages: Record<SemesterRepositoryError["code"], string> = {
  NOT_FOUND: "Semester tidak ditemukan.",
  CONFLICT: "Kombinasi tahun ajaran dan jenis semester sudah digunakan.",
  MASTER_IN_USE: "Semester masih memiliki kelas dan tidak dapat dihapus.",
  VALIDATION_ERROR: "Periksa kembali data semester.",
  INTERNAL_ERROR: "Data semester belum dapat diproses. Coba lagi.",
};

export function createSemesterService(repository: SemesterRepository): SemesterService {
  async function run<T>(operation: () => Promise<T>): Promise<Result<T>> {
    try {
      return success(await operation());
    } catch (error) {
      if (error instanceof SemesterRepositoryError) {
        return failure(error.code, errorMessages[error.code]);
      }

      return failure("INTERNAL_ERROR", errorMessages.INTERNAL_ERROR);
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
      const parsed = semesterFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<Page<SemesterDto>>(parsed.error);

      return run(() => repository.list(actor.id, parsed.data));
    },
    async get(actor, id) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<SemesterDto>(parsedId.error);

      return run(() => repository.get(actor.id, parsedId.data));
    },
    async create(actor, input) {
      const parsed = semesterInputSchema.safeParse(input);

      if (!parsed.success) return invalid<SemesterDto>(parsed.error);

      return run(() => repository.create(actor.id, parsed.data));
    },
    async update(actor, id, changes) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<SemesterDto>(parsedId.error);

      const parsedChanges = semesterChangesSchema.safeParse(changes);

      if (!parsedChanges.success) return invalid<SemesterDto>(parsedChanges.error);

      return run(() => repository.update(actor.id, parsedId.data, parsedChanges.data));
    },
    async remove(actor, id) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<{ id: UUID }>(parsedId.error);

      return run(() => repository.remove(actor.id, parsedId.data));
    },
    async setSemesterActive(actor, id, active) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<SemesterDto>(parsedId.error);

      const parsedActive = activeSchema.safeParse(active);

      if (!parsedActive.success) return invalid<SemesterDto>(parsedActive.error);

      return run(() => repository.setSemesterActive(actor.id, parsedId.data, parsedActive.data));
    },
    async activeSemesters(actor) {
      return run(() => repository.activeSemesters(actor.id));
    },
  };
}
