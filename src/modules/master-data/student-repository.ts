import type { Page } from "@/modules/shared";
import type { StudentChanges, StudentFilters, StudentInput } from "./schemas";
import type { EligibleStudentFilters, StudentDto, UUID } from "./types";

export type { StudentChanges, StudentFilters, StudentInput };

export class StudentRepositoryError extends Error {
  constructor(
    readonly code:
      | "NOT_FOUND"
      | "CONFLICT"
      | "MASTER_IN_USE"
      | "INVALID_PROGRAM"
      | "INTERNAL_ERROR",
  ) {
    super(code);
    this.name = "StudentRepositoryError";
  }
}

export type StudentRepository = {
  list(actorId: UUID, filters: StudentFilters): Promise<Page<StudentDto>>;
  eligibleStudents(actorId: UUID, filters: EligibleStudentFilters): Promise<Page<StudentDto>>;
  get(actorId: UUID, id: UUID): Promise<StudentDto>;
  create(actorId: UUID, input: StudentInput): Promise<StudentDto>;
  update(actorId: UUID, id: UUID, changes: StudentChanges): Promise<StudentDto>;
  remove(actorId: UUID, id: UUID): Promise<{ id: UUID }>;
};
