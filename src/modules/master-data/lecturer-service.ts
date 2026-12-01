import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Page, Result } from "@/modules/shared";
import { z } from "zod";
import {
  eligibleLecturerFiltersSchema,
  lecturerChangesSchema,
  lecturerFiltersSchema,
  lecturerInputSchema,
} from "./schemas";
import type {
  EligibleLecturerFilters,
  LecturerChanges,
  LecturerFilters,
  LecturerInput,
} from "./schemas";
import { LecturerRepositoryError } from "./lecturer-repository";
import type { LecturerRepository } from "./lecturer-repository";
import type { LecturerSummary } from "./lecturer-repository";
import type { LecturerDto, UUID } from "./types";

export type LecturerService = {
  list(actor: Administrator, filters?: LecturerFilters): Promise<Result<Page<LecturerDto>>>;
  listSummary(actor: Administrator): Promise<Result<LecturerSummary>>;
  eligibleLecturers(
    actor: Administrator,
    filters?: EligibleLecturerFilters,
  ): Promise<Result<Page<LecturerDto>>>;
  get(actor: Administrator, id: UUID): Promise<Result<LecturerDto>>;
  create(actor: Administrator, input: LecturerInput): Promise<Result<LecturerDto>>;
  update(actor: Administrator, id: UUID, changes: LecturerChanges): Promise<Result<LecturerDto>>;
  remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>;
};

const uuidSchema = z.uuid();

export function createLecturerService(repository: LecturerRepository): LecturerService {
  async function run<T>(operation: () => Promise<T>): Promise<Result<T>> {
    try {
      return success(await operation());
    } catch (error) {
      if (error instanceof LecturerRepositoryError) {
        const messages = {
          NOT_FOUND: "Dosen tidak ditemukan.",
          CONFLICT: "NIP sudah digunakan dosen lain. NIP harus unik.",
          MASTER_IN_USE: "Dosen masih ditugaskan dan tidak dapat dihapus.",
          INTERNAL_ERROR: "Data dosen belum dapat diproses. Coba lagi.",
        };

        return failure(error.code, messages[error.code]);
      }

      return failure("INTERNAL_ERROR", "Data dosen belum dapat diproses. Coba lagi.");
    }
  }

  function invalid<T>(error: z.ZodError): Result<T> {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali data dosen yang diisi.",
        issues: error.issues.map((issue) => ({
          field: issue.path.map(String).join(".") || "input",
          message: issue.message,
        })),
      },
    };
  }

  return {
    async list(actor, filters) {
      const parsed = lecturerFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<Page<LecturerDto>>(parsed.error);

      return run(() => repository.list(actor.id, parsed.data));
    },
    async listSummary(actor) {
      return run(() => repository.listSummary(actor.id));
    },
    async eligibleLecturers(actor, filters) {
      const parsed = eligibleLecturerFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<Page<LecturerDto>>(parsed.error);

      return run(() => repository.eligibleLecturers(actor.id, parsed.data));
    },
    async get(actor, id) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<LecturerDto>(parsedId.error);

      return run(() => repository.get(actor.id, parsedId.data));
    },
    async create(actor, input) {
      const parsed = lecturerInputSchema.safeParse(input);

      if (!parsed.success) return invalid<LecturerDto>(parsed.error);

      return run(() => repository.create(actor.id, parsed.data));
    },
    async update(actor, id, changes) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<LecturerDto>(parsedId.error);

      const parsedChanges = lecturerChangesSchema.safeParse(changes);

      if (!parsedChanges.success) return invalid<LecturerDto>(parsedChanges.error);

      return run(() => repository.update(actor.id, parsedId.data, parsedChanges.data));
    },
    async remove(actor, id) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<{ id: UUID }>(parsedId.error);

      return run(() => repository.remove(actor.id, parsedId.data));
    },
  };
}
