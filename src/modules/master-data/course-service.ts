import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Page, Result } from "@/modules/shared";
import { z } from "zod";
import {
  classCreationOptionsFiltersSchema,
  courseChangesSchema,
  courseFiltersSchema,
  courseInputSchema,
} from "./course-schemas";
import type {
  ClassCreationOptionsFilters,
  CourseChanges,
  CourseFilters,
  CourseInput,
} from "./course-schemas";
import { CourseRepositoryError } from "./course-repository";
import type { CourseRepository } from "./course-repository";
import type { ClassCreationOptions, CourseDto, UUID } from "./types";

export type CourseService = {
  list(actor: Administrator, filters?: CourseFilters): Promise<Result<Page<CourseDto>>>;
  get(actor: Administrator, id: UUID): Promise<Result<CourseDto>>;
  create(actor: Administrator, input: CourseInput): Promise<Result<CourseDto>>;
  update(actor: Administrator, id: UUID, changes: CourseChanges): Promise<Result<CourseDto>>;
  remove(actor: Administrator, id: UUID): Promise<Result<{ id: UUID }>>;
  classCreationOptions(
    actor: Administrator,
    filters?: ClassCreationOptionsFilters,
  ): Promise<Result<ClassCreationOptions>>;
};

const uuidSchema = z.uuid();

const errorMessages: Record<CourseRepositoryError["code"], string> = {
  NOT_FOUND: "Mata kuliah atau program studi tidak ditemukan.",
  CONFLICT: "Kode mata kuliah sudah digunakan.",
  MASTER_IN_USE: "Mata kuliah masih digunakan oleh kelas.",
  VALIDATION_ERROR: "Periksa kembali data mata kuliah.",
  INTERNAL_ERROR: "Data mata kuliah belum dapat diproses. Coba lagi.",
};

export function createCourseService(repository: CourseRepository): CourseService {
  async function run<T>(operation: () => Promise<T>): Promise<Result<T>> {
    try {
      return success(await operation());
    } catch (error) {
      if (error instanceof CourseRepositoryError) {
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
      const parsed = courseFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<Page<CourseDto>>(parsed.error);

      return run(() => repository.list(actor.id, parsed.data));
    },
    async get(actor, id) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<CourseDto>(parsedId.error);

      return run(() => repository.get(actor.id, parsedId.data));
    },
    async create(actor, input) {
      const parsed = courseInputSchema.safeParse(input);

      if (!parsed.success) return invalid<CourseDto>(parsed.error);

      return run(() => repository.create(actor.id, parsed.data));
    },
    async update(actor, id, changes) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<CourseDto>(parsedId.error);

      const parsedChanges = courseChangesSchema.safeParse(changes);

      if (!parsedChanges.success) return invalid<CourseDto>(parsedChanges.error);

      return run(() => repository.update(actor.id, parsedId.data, parsedChanges.data));
    },
    async remove(actor, id) {
      const parsedId = uuidSchema.safeParse(id);

      if (!parsedId.success) return invalid<{ id: UUID }>(parsedId.error);

      return run(() => repository.remove(actor.id, parsedId.data));
    },
    async classCreationOptions(actor, filters) {
      const parsed = classCreationOptionsFiltersSchema.safeParse(filters ?? {});

      if (!parsed.success) return invalid<ClassCreationOptions>(parsed.error);

      return run(() => repository.classCreationOptions(actor.id, parsed.data));
    },
  };
}
