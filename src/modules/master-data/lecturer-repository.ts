import type { Page } from "@/modules/shared";
import type { LecturerDto, UUID } from "./types";
import type {
  EligibleLecturerFilterData,
  LecturerFilterData,
  LecturerChangeData,
  LecturerCreateData,
} from "./schemas";

export class LecturerRepositoryError extends Error {
  constructor(readonly code: "NOT_FOUND" | "CONFLICT" | "MASTER_IN_USE" | "INTERNAL_ERROR") {
    super(code);
    this.name = "LecturerRepositoryError";
  }
}

export type LecturerSummary = {
  total: number;
  departments: string[];
};

export type LecturerRepository = {
  list(actorId: UUID, filters: LecturerFilterData): Promise<Page<LecturerDto>>;
  listSummary(actorId: UUID): Promise<LecturerSummary>;
  eligibleLecturers(actorId: UUID, filters: EligibleLecturerFilterData): Promise<Page<LecturerDto>>;
  get(actorId: UUID, id: UUID): Promise<LecturerDto>;
  create(actorId: UUID, input: LecturerCreateData): Promise<LecturerDto>;
  update(actorId: UUID, id: UUID, changes: LecturerChangeData): Promise<LecturerDto>;
  remove(actorId: UUID, id: UUID): Promise<{ id: UUID }>;
};
