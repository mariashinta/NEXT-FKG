import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import {
  archiveClassTargetSchema,
  archiveEntrySchema,
  archiveLastChangedAtSchema,
  archiveMutationSchema,
  archiveOperationTargetSchema,
  archivePreviewTargetSchema,
  archiveRemoveInputSchema,
  archiveUploadInputSchema,
} from "./schemas";
import { invalidInput, mapRepositoryError } from "./service-errors";
import { createArchiveClassStatusService } from "./class-status-service";
import { createArchiveSummaryService } from "./summary-service";
import { createArchiveObjectKey, validateArchiveUploadFile } from "./upload-validation";
import type {
  ArchiveEntry,
  ArchiveHistoryRepository,
  ArchiveHistoryService,
  ArchiveMutation,
  ArchiveOperationRepository,
  ArchiveOperationService,
  ArchiveRemoveRepository,
  ArchiveRemoveService,
  ArchiveRepository,
  ArchiveService,
  ArchiveUploadRepository,
  ArchiveUploadService,
  DeleteArchiveInput,
  PrivateFile,
  UUID,
} from "./types";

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
    async getLastChangedAt(actor: Administrator, classId: UUID): Promise<Result<string | null>> {
      const parsed = archiveClassTargetSchema.safeParse({ classId });

      if (!parsed.success) {
        return invalidInput<string | null>(parsed.error, "Identitas kelas tidak sah.");
      }

      try {
        const lastChangedAt = await repository.getLastChangedAt(actor.id, parsed.data.classId);

        return success(archiveLastChangedAtSchema.parse(lastChangedAt));
      } catch (error) {
        return mapRepositoryError<string | null>(error);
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
  const summaryService = createArchiveSummaryService(repository);
  const classStatusService = createArchiveClassStatusService(repository);

  return {
    upload: uploadService.upload,
    remove: removeService.remove,
    getOperation: operationService.getOperation,
    listHistory: historyService.listHistory,
    getLastChangedAt: historyService.getLastChangedAt,
    openPreview: historyService.openPreview,
    listArchiveSummary: summaryService.listArchiveSummary,
    getCompleteness: summaryService.getCompleteness,
    getWorkspaceSummary: summaryService.getWorkspaceSummary,
    getClassStatus: classStatusService.getClassStatus,
    exportArchiveSummary: summaryService.exportArchiveSummary,
  };
}

export { createArchiveClassStatusService } from "./class-status-service";

export { createArchiveSummaryService } from "./summary-service";
