import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import type { z } from "zod";
import { ArchiveRepositoryError } from "./repository";
import {
  archiveClassTargetSchema,
  archiveEntrySchema,
  archiveMutationSchema,
  archiveOperationTargetSchema,
  archivePreviewTargetSchema,
  archiveRemoveInputSchema,
  archiveUploadInputSchema,
} from "./schemas";
import { createArchiveObjectKey, validateArchiveUploadFile } from "./upload-validation";
import type {
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveHistoryRepository,
  ArchiveHistoryService,
  ArchiveMutation,
  ArchiveOperationRepository,
  ArchiveOperationService,
  ArchiveRemoveRepository,
  ArchiveRemoveService,
  ArchiveRepository,
  ArchiveScope,
  ArchiveService,
  ArchiveSummaryRow,
  ArchiveUploadRepository,
  ArchiveUploadService,
  DeleteArchiveInput,
  PrivateFile,
  UUID,
} from "./types";

const repositoryErrorMessages: Record<ArchiveRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas atau berkas arsip tidak ditemukan.",
  CONFLICT: "Penghapusan berkas arsip ini sedang berlangsung.",
  REQUEST_ID_CONFLICT: "ID permintaan arsip sudah dipakai untuk operasi atau sasaran lain.",
  INVALID_TRANSITION: "Transisi status operasi arsip tidak sah.",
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

export function createArchiveUploadService(
  repository: ArchiveUploadRepository,
): ArchiveUploadService {
  return {
    async upload(actor: Administrator, input): Promise<Result<ArchiveMutation>> {
      const parsed = archiveUploadInputSchema.safeParse({
        classId: input.classId,
        kind: input.kind,
        requestId: input.requestId,
      });

      if (!parsed.success) {
        return invalidInput<ArchiveMutation>(parsed.error, "Permintaan unggah arsip tidak sah.");
      }

      if (!(input.file instanceof File)) {
        return {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Berkas arsip wajib dipilih.",
            issues: [{ field: "file", message: "Berkas arsip wajib dipilih." }],
          },
        };
      }

      const fileValidation = await validateArchiveUploadFile(input.file);

      if (!fileValidation.ok) {
        return {
          ok: false,
          error: {
            code: fileValidation.code,
            message: fileValidation.message,
            issues: [{ field: fileValidation.field, message: fileValidation.message }],
          },
        };
      }

      try {
        const mutation = await repository.upload(actor.id, {
          ...parsed.data,
          objectKey: createArchiveObjectKey(parsed.data.classId, parsed.data.requestId),
          ...fileValidation.data,
        });

        return success(archiveMutationSchema.parse(mutation));
      } catch (error) {
        return mapRepositoryError<ArchiveMutation>(error);
      }
    },
  };
}

export function createArchiveRemoveService(
  repository: ArchiveRemoveRepository,
): ArchiveRemoveService {
  return {
    async remove(
      actor: Administrator,
      input: DeleteArchiveInput,
    ): Promise<Result<ArchiveMutation>> {
      const parsed = archiveRemoveInputSchema.safeParse(input);

      if (!parsed.success) {
        return invalidInput<ArchiveMutation>(parsed.error, "Permintaan hapus arsip tidak sah.");
      }

      try {
        const mutation = await repository.remove(actor.id, parsed.data);

        return success(archiveMutationSchema.parse(mutation));
      } catch (error) {
        return mapRepositoryError<ArchiveMutation>(error);
      }
    },
  };
}

export function createArchiveOperationService(
  repository: ArchiveOperationRepository,
): ArchiveOperationService {
  return {
    async getOperation(
      actor: Administrator,
      classId: UUID,
      requestId: UUID,
    ): Promise<Result<ArchiveMutation>> {
      const parsed = archiveOperationTargetSchema.safeParse({ classId, requestId });

      if (!parsed.success) {
        return invalidInput<ArchiveMutation>(parsed.error, "Identitas operasi arsip tidak sah.");
      }

      try {
        const mutation = await repository.getOperation(
          actor.id,
          parsed.data.classId,
          parsed.data.requestId,
        );

        return success(archiveMutationSchema.parse(mutation));
      } catch (error) {
        return mapRepositoryError<ArchiveMutation>(error);
      }
    },
  };
}

export function createArchiveService(repository: ArchiveRepository): ArchiveService {
  const historyService = createArchiveHistoryService(repository);
  const uploadService = createArchiveUploadService(repository);
  const removeService = createArchiveRemoveService(repository);
  const operationService = createArchiveOperationService(repository);

  return {
    upload: uploadService.upload,
    remove: removeService.remove,
    getOperation: operationService.getOperation,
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
