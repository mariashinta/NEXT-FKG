import type { Page } from "@/modules/shared";
import type { SemesterDto, UUID } from "./types";
import type { SemesterChanges, SemesterInput, SemesterListFilters } from "./schemas";

export type { SemesterChanges, SemesterInput };

export class SemesterRepositoryError extends Error {
  constructor(
    readonly code:
      | "NOT_FOUND"
      | "CONFLICT"
      | "MASTER_IN_USE"
      | "VALIDATION_ERROR"
      | "INTERNAL_ERROR",
  ) {
    super(code);
    this.name = "SemesterRepositoryError";
  }
}

export type SemesterRepository = {
  list(actorId: UUID, filters: SemesterListFilters): Promise<Page<SemesterDto>>;
  get(actorId: UUID, id: UUID): Promise<SemesterDto>;
  create(actorId: UUID, input: SemesterInput): Promise<SemesterDto>;
  update(actorId: UUID, id: UUID, changes: SemesterChanges): Promise<SemesterDto>;
  remove(actorId: UUID, id: UUID): Promise<{ id: UUID }>;
  setSemesterActive(actorId: UUID, id: UUID, active: boolean): Promise<SemesterDto>;
  activeSemesters(actorId: UUID): Promise<SemesterDto[]>;
};
