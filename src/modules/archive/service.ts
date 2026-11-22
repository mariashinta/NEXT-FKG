import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import type {
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveMutation,
  ArchiveRepository,
  ArchiveScope,
  ArchiveService,
  ArchiveSummaryRow,
  PrivateFile,
  UUID,
} from "./types";

export function createArchiveService(repository: ArchiveRepository): ArchiveService {
  return {
    async upload(_actor: Administrator, input): Promise<Result<ArchiveMutation>> {
      return success(repository.upload(input));
    },
    async remove(_actor: Administrator, input): Promise<Result<ArchiveMutation>> {
      return success(repository.remove(input));
    },
    async getOperation(
      _actor: Administrator,
      classId: UUID,
      requestId: UUID,
    ): Promise<Result<ArchiveMutation>> {
      return success(repository.getOperation(classId, requestId));
    },
    async listHistory(_actor: Administrator, classId: UUID): Promise<Result<ArchiveEntry[]>> {
      return success(repository.listHistory(classId));
    },
    async openPreview(
      _actor: Administrator,
      classId: UUID,
      archiveId: UUID,
    ): Promise<Result<PrivateFile>> {
      return success(repository.openPreview(classId, archiveId));
    },
    async listArchiveSummary(
      _actor: Administrator,
      scope: ArchiveScope,
    ): Promise<Result<ArchiveSummaryRow[]>> {
      return success(repository.listArchiveSummary(scope));
    },
    async getCompleteness(
      _actor: Administrator,
      scope: ArchiveScope,
    ): Promise<Result<ArchiveCompleteness>> {
      return success(repository.getCompleteness(scope));
    },
    async exportArchiveSummary(
      _actor: Administrator,
      scope: ArchiveScope,
    ): Promise<Result<Download>> {
      return success(repository.exportArchiveSummary(scope));
    },
  };
}
