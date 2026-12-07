import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import type { z } from "zod";
import { ArchiveRepositoryError } from "./repository";
import {
  archiveClassTargetSchema,
  archiveEntrySchema,
  archivePreviewTargetSchema,
} from "./schemas";
import type {
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveHistoryRepository,
  ArchiveHistoryService,
  ArchiveMutation,
  ArchiveRepository,
  ArchiveScope,
  ArchiveService,
  ArchiveSummaryRow,
  PrivateFile,
  UUID,
} from "./types";

const repositoryErrorMessages: Record<ArchiveRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas atau berkas arsip tidak ditemukan.",
  ARCHIVE_DELETE_PENDING: "Penghapusan berkas arsip sedang diperiksa.",
  STORAGE_UNAVAILABLE: "Berkas arsip tidak dapat dibuka. Coba lagi.",
  DEPENDENCY_UNAVAILABLE: "Arsip belum dapat dimuat. Coba lagi.",
  INTERNAL_ERROR: "Arsip belum dapat diproses. Coba lagi.",
};

function invalidInput<T>(error: z.ZodError, message: string): Result<T> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
      issues: error.issues.map((issue) => ({
        field: issue.path.map(String).join(".") || "input",
        message: issue.message,
      })),
    },
  };
}

function mapRepositoryError<T>(cause: unknown): Result<T> {
  const code = cause instanceof ArchiveRepositoryError ? cause.code : "INTERNAL_ERROR";

  return failure(code, repositoryErrorMessages[code]);
}

export function createArchiveHistoryService(
  repository: ArchiveHistoryRepository,
): ArchiveHistoryService {
  return {
    async listHistory(actor: Administrator, classId: UUID): Promise<Result<ArchiveEntry[]>> {
      const parsed = archiveClassTargetSchema.safeParse({ classId });

      if (!parsed.success) {
        return invalidInput<ArchiveEntry[]>(parsed.error, "Identitas kelas tidak sah.");
      }

      try {
        const entries = await repository.listHistory(actor.id, parsed.data.classId);

        return success(archiveEntrySchema.array().parse(entries));
      } catch (error) {
        return mapRepositoryError<ArchiveEntry[]>(error);
      }
    },
    async openPreview(
      actor: Administrator,
      classId: UUID,
      archiveId: UUID,
    ): Promise<Result<PrivateFile>> {
      const parsed = archivePreviewTargetSchema.safeParse({ classId, archiveId });

      if (!parsed.success) {
        return invalidInput<PrivateFile>(parsed.error, "Identitas arsip tidak sah.");
      }

      try {
        const file = await repository.openPreview(
          actor.id,
          parsed.data.classId,
          parsed.data.archiveId,
        );

        return success(file);
      } catch (error) {
        return mapRepositoryError<PrivateFile>(error);
      }
    },
  };
}

export function createArchiveService(repository: ArchiveRepository): ArchiveService {
  const historyService = createArchiveHistoryService(repository);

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
    listHistory: historyService.listHistory,
    openPreview: historyService.openPreview,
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
