import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { archiveClassStatusSchema, archiveClassTargetSchema } from "./schemas";
import { invalidInput, mapRepositoryError } from "./service-errors";
import type {
  ArchiveClassStatus,
  ArchiveClassStatusRepository,
  ArchiveClassStatusService,
  UUID,
} from "./types";

export function createArchiveClassStatusService(
  repository: ArchiveClassStatusRepository,
): ArchiveClassStatusService {
  return {
    async getClassStatus(actor: Administrator, classId: UUID): Promise<Result<ArchiveClassStatus>> {
      const parsed = archiveClassTargetSchema.safeParse({ classId });

      if (!parsed.success) {
        return invalidInput<ArchiveClassStatus>(parsed.error, "Identitas kelas tidak sah.");
      }

      try {
        const status = await repository.getClassStatus(actor.id, parsed.data.classId);

        return success(archiveClassStatusSchema.parse(status));
      } catch (error) {
        return mapRepositoryError<ArchiveClassStatus>(error);
      }
    },
  };
}
