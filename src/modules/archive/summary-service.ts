import type { Administrator } from "@/modules/identity";
import { csvDownload, success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import {
  archiveCompletenessSchema,
  archiveScopeSchema,
  archiveSummarySchema,
  archiveViewFiltersSchema,
  archiveWorkspaceSummarySchema,
} from "./schemas";
import { invalidInput, mapRepositoryError } from "./service-errors";
import { formatArchiveSummaryCsv } from "./summary-csv";
import { filterArchiveSummaryRows } from "./summary-view";
import type {
  ArchiveCompleteness,
  ArchiveScope,
  ArchiveSummaryRepository,
  ArchiveSummaryRow,
  ArchiveSummaryService,
  ArchiveViewFilters,
  ArchiveWorkspaceSummary,
} from "./types";

const archiveExportFileName = "rekap-arsip.csv";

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
    async getWorkspaceSummary(
      actor: Administrator,
      scope: ArchiveScope,
    ): Promise<Result<ArchiveWorkspaceSummary>> {
      const parsed = archiveScopeSchema.safeParse(scope);

      if (!parsed.success) {
        return invalidInput<ArchiveWorkspaceSummary>(
          parsed.error,
          "Cakupan filter arsip tidak sah.",
        );
      }

      try {
        const summary = await repository.getWorkspaceSummary(actor.id, parsed.data);

        return success(archiveWorkspaceSummarySchema.parse(summary));
      } catch (error) {
        return mapRepositoryError<ArchiveWorkspaceSummary>(error);
      }
    },
    async exportArchiveSummary(
      actor: Administrator,
      scope: ArchiveScope,
      view: ArchiveViewFilters = {},
    ): Promise<Result<Download>> {
      const parsed = archiveScopeSchema.safeParse(scope);

      if (!parsed.success) {
        return invalidInput<Download>(parsed.error, "Cakupan filter arsip tidak sah.");
      }

      const parsedView = archiveViewFiltersSchema.safeParse(view);

      if (!parsedView.success) {
        return invalidInput<Download>(parsedView.error, "Filter arsip tidak sah.");
      }

      try {
        const rows = await repository.listArchiveSummary(actor.id, parsed.data);
        const validatedRows = archiveSummarySchema.array().parse(rows);
        const filteredRows = filterArchiveSummaryRows(validatedRows, parsedView.data);

        return success(csvDownload(archiveExportFileName, formatArchiveSummaryCsv(filteredRows)));
      } catch (error) {
        return mapRepositoryError<Download>(error);
      }
    },
  };
}
