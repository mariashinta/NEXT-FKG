import type { Page } from "@/modules/shared";
import type { CourseDto, UUID } from "./types";
import type {
  ClassCreationOptionsFilters,
  CourseChangeData,
  CourseCreateData,
  CourseFilterData,
} from "./course-schemas";
import type { ClassCreationOptions } from "./types";

export class CourseRepositoryError extends Error {
  constructor(
    readonly code:
      | "NOT_FOUND"
      | "CONFLICT"
      | "MASTER_IN_USE"
      | "VALIDATION_ERROR"
      | "INTERNAL_ERROR",
  ) {
    super(code);
    this.name = "CourseRepositoryError";
  }
}

export type CourseRepository = {
  list(actorId: UUID, filters: CourseFilterData): Promise<Page<CourseDto>>;
  get(actorId: UUID, id: UUID): Promise<CourseDto>;
  create(actorId: UUID, input: CourseCreateData): Promise<CourseDto>;
  update(actorId: UUID, id: UUID, changes: CourseChangeData): Promise<CourseDto>;
  remove(actorId: UUID, id: UUID): Promise<{ id: UUID }>;
  classCreationOptions(
    actorId: UUID,
    filters: ClassCreationOptionsFilters,
  ): Promise<ClassCreationOptions>;
};
