import type { Page } from "@/modules/shared";
import type { ProgramDto, UUID } from "./types";
import type { ProgramChanges, ProgramFilters, ProgramInput } from "./schemas";

export type { ProgramChanges, ProgramFilters, ProgramInput };

export class ProgramRepositoryError extends Error {
  constructor(readonly code: "NOT_FOUND" | "CONFLICT" | "MASTER_IN_USE" | "INTERNAL_ERROR") {
    super(code);
    this.name = "ProgramRepositoryError";
  }
}

export type ProgramRepository = {
  findListPage(actorId: UUID, id: UUID, pageSize: number): Promise<number>;
  list(actorId: UUID, filters: ProgramFilters): Promise<Page<ProgramDto>>;
  get(actorId: UUID, id: UUID): Promise<ProgramDto>;
  create(actorId: UUID, input: ProgramInput): Promise<ProgramDto>;
  update(actorId: UUID, id: UUID, changes: ProgramChanges): Promise<ProgramDto>;
  remove(actorId: UUID, id: UUID): Promise<{ id: UUID }>;
};
