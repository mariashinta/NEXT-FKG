import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Page, Result } from "@/modules/shared";
import { z } from "zod";
import {
  PROGRAM_LIST_PAGE_SIZE,
  programChangesSchema,
  programFiltersSchema,
  programInputSchema,
} from "./schemas";
import type { ProgramChanges, ProgramFilters, ProgramInput } from "./schemas";
import type { ProgramDto, UUID } from "./types";
import { ProgramRepositoryError } from "./program-repository";
import type { ProgramRepository } from "./program-repository";

export type ProgramService = {
  findListPage(actor: Administrator, id: UUID): Promise<Result<number>>;
  list(actor: Administrator, filters?: ProgramFilters): Promise<Result<Page<ProgramDto>>>;
  get(actor: Administrator, id: UUID): Promise<Result<ProgramDto>>;
  create(actor: Administrator, input: ProgramInput): Promise<Result<ProgramDto>>;
  update(actor: Administrator, id: UUID, changes: ProgramChanges): Promise<Result<ProgramDto>>;
  remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>;
};

const uuidSchema = z.uuid();

export function createProgramService(_repository: ProgramRepository): ProgramService {
  async function run<T>(operation: () => Promise<T>): Promise<Result<T>> {
    try {
      return success(await operation());
    } catch (error) {
      if (error instanceof ProgramRepositoryError) {
        const messages = {
          NOT_FOUND: "Program studi tidak ditemukan.",
          CONFLICT: "Kode program studi sudah digunakan.",
          MASTER_IN_USE: "Program studi masih digunakan dan tidak dapat dihapus.",
          INTERNAL_ERROR: "Data program studi belum dapat diproses. Coba lagi.",
        };

        return failure(error.code, messages[error.code]);
      }

      return failure("INTERNAL_ERROR", "Data program studi belum dapat diproses. Coba lagi.");
    }
  }

  function invalid<T>(error: { issues: { path: PropertyKey[]; message: string }[] }): Result<T> {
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
    async findListPage(actor, id) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<number>(parsedId.error);

      return run(() => _repository.findListPage(actor.id, parsedId.data, PROGRAM_LIST_PAGE_SIZE));
    },
    async list(actor, filters?: ProgramFilters) {
      const parsed = programFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<Page<ProgramDto>>(parsed.error);

      return run(() => _repository.list(actor.id, parsed.data));
    },
    async get(actor, id: UUID) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<ProgramDto>(parsedId.error);

      return run(() => _repository.get(actor.id, parsedId.data));
    },
    async create(actor, input: ProgramInput) {
      const parsed = programInputSchema.safeParse(input);

      if (!parsed.success) return invalid<ProgramDto>(parsed.error);

      return run(() => _repository.create(actor.id, parsed.data));
    },
    async update(actor, id: UUID, changes: ProgramChanges) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<ProgramDto>(parsedId.error);

      const parsedChanges = programChangesSchema.safeParse(changes);

      if (!parsedChanges.success) return invalid<ProgramDto>(parsedChanges.error);

      return run(() => _repository.update(actor.id, parsedId.data, parsedChanges.data));
    },
    async remove(actor, id: UUID) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<{ id: UUID }>(parsedId.error);

      return run(() => _repository.remove(actor.id, parsedId.data));
    },
  };
}
