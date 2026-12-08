import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { archiveCompletenessSchema, archiveScopeSchema, archiveSummarySchema } from "./schemas";
import { invalidInput, mapRepositoryError } from "./service-errors";
import type {
  ArchiveCompleteness,
  ArchiveScope,
  ArchiveSummaryRepository,
  ArchiveSummaryRow,
  ArchiveSummaryService,
} from "./types";

export function createArchiveSummaryService(
  repository: ArchiveSummaryRepository,
): ArchiveSummaryService {
  return {
    async listArchiveSummary(
      actor: Administrator,
      scope: ArchiveScope,
    ): Promise<Result<ArchiveSummaryRow[]>> {
      const parsed = archiveScopeSchema.safeParse(scope);

      if (!parsed.success) {
        return invalidInput<ArchiveSummaryRow[]>(parsed.error, "Cakupan filter arsip tidak sah.");
      }

      try {
        const rows = await repository.listArchiveSummary(actor.id, parsed.data);

        return success(archiveSummarySchema.array().parse(rows));
      } catch (error) {
        return mapRepositoryError<ArchiveSummaryRow[]>(error);
      }
    },
    async getCompleteness(
      actor: Administrator,
      scope: ArchiveScope,
    ): Promise<Result<ArchiveCompleteness>> {
      const parsed = archiveScopeSchema.safeParse(scope);

      if (!parsed.success) {
        return invalidInput<ArchiveCompleteness>(parsed.error, "Cakupan filter arsip tidak sah.");
      }

      try {
        const summary = await repository.getCompleteness(actor.id, parsed.data);

        return success(archiveCompletenessSchema.parse(summary));
      } catch (error) {
        return mapRepositoryError<ArchiveCompleteness>(error);
      }
    },
  };
}
