import "server-only";
import { and, desc, eq } from "drizzle-orm";
import type { WorkPermit } from "@/modules/system-operations";
import { arsipDokumen, arsipOperasi } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas } from "@/server/db/schema";
import { acquireApplicationStreamPermit } from "@/server/system/work-gate";
import { mapJournalStateToMutation } from "./operation-outcomes";
import { mapArchiveDatabaseError, readOnlyTransactionOptions } from "./postgres-errors";
import { removeArchiveWithPostgres } from "./postgres-remove-repository";
import {
  getArchiveCompletenessWithPostgres,
  getClassLastChangedAtWithPostgres,
  getClassStatusWithPostgres,
  getWorkspaceSummaryWithPostgres,
  listArchiveSummaryWithPostgres,
} from "./postgres-summary-repository";
import { uploadArchiveWithPostgres } from "./postgres-upload-repository";
import { ArchiveRepositoryError } from "./repository";
import { archiveEntrySchema } from "./schemas";
import type {
  ArchiveClassStatus,
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveHistoryRepository,
  ArchiveMutation,
  ArchiveObjectStore,
  ArchiveOperationRepository,
  ArchiveRemoveRepository,
  ArchiveScope,
  ArchiveSummaryRepository,
  ArchiveSummaryRow,
  ArchiveUploadRepository,
  ArchiveWorkspaceSummary,
  DeleteArchiveInput,
  PreparedArchiveUpload,
  PrivateFile,
  UUID,
} from "./types";

function wrapStreamWithPermit(
  rawStream: ReadableStream<Uint8Array>,
  permit: WorkPermit,
): ReadableStream<Uint8Array> {
  const reader = rawStream.getReader();

  const cleanup = () => {
    try {
      reader.releaseLock();
    } catch {
      // Lock may already be released after stream teardown.
    }

    permit.release();
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const result = await reader.read();

        if (result.done) {
          cleanup();
          controller.close();

          return;
        }

        controller.enqueue(result.value);
      } catch (error) {
        cleanup();
        controller.error(error);
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        cleanup();
      }
    },
  });
}

export class PostgresArchiveRepository
  implements
    ArchiveHistoryRepository,
    ArchiveOperationRepository,
    ArchiveSummaryRepository,
    ArchiveUploadRepository,
    ArchiveRemoveRepository
{
  constructor(private readonly objectStore: ArchiveObjectStore) {}

  async upload(actorId: UUID, input: PreparedArchiveUpload): Promise<ArchiveMutation> {
    return uploadArchiveWithPostgres(actorId, this.objectStore, input);
  }

  async remove(actorId: UUID, input: DeleteArchiveInput): Promise<ArchiveMutation> {
    return removeArchiveWithPostgres(actorId, this.objectStore, input);
  }

  async getOperation(actorId: UUID, classId: UUID, requestId: UUID): Promise<ArchiveMutation> {
    try {
      return await withIdentityRlsContext(
        actorId,
        async (transaction) => {
          const [row] = await transaction
            .select({
              id: arsipOperasi.id,
              operation: arsipOperasi.operation,
              archiveId: arsipOperasi.archiveId,
              state: arsipOperasi.state,
              lastErrorCode: arsipOperasi.lastErrorCode,
            })
            .from(arsipOperasi)
            .where(
              and(
                eq(arsipOperasi.id, requestId),
                eq(arsipOperasi.kelasId, classId),
                eq(arsipOperasi.actorId, actorId),
              ),
            );

          if (!row) {
            throw new ArchiveRepositoryError("NOT_FOUND");
          }

          return mapJournalStateToMutation(row);
        },
        readOnlyTransactionOptions,
      );
    } catch (cause) {
      throw mapArchiveDatabaseError(cause);
    }
  }

  async listHistory(actorId: UUID, classId: UUID): Promise<ArchiveEntry[]> {
    try {
      return await withIdentityRlsContext(
        actorId,
        async (transaction) => {
          const [classRow] = await transaction
            .select({ id: kelas.id })
            .from(kelas)
            .where(eq(kelas.id, classId));

          if (!classRow) {
            throw new ArchiveRepositoryError("NOT_FOUND");
          }

          const rows = await transaction
            .select({
              id: arsipDokumen.id,
              classId: arsipDokumen.kelasId,
              kind: arsipDokumen.jenisDokumen,
              fileName: arsipDokumen.fileName,
              fileSize: arsipDokumen.fileSize,
              fileType: arsipDokumen.fileType,
              uploadedBy: arsipDokumen.uploadedBy,
              createdAt: arsipDokumen.createdAt,
            })
            .from(arsipDokumen)
            .where(eq(arsipDokumen.kelasId, classId))
            .orderBy(desc(arsipDokumen.createdAt), desc(arsipDokumen.id));

          return rows.map((row) =>
            archiveEntrySchema.parse({
              id: row.id,
              classId: row.classId,
              kind: row.kind,
              fileName: row.fileName,
              fileSize: row.fileSize,
              fileType: row.fileType,
              uploadedBy: row.uploadedBy,
              createdAt: row.createdAt.toISOString(),
            }),
          );
        },
        readOnlyTransactionOptions,
      );
    } catch (cause) {
      throw mapArchiveDatabaseError(cause);
    }
  }

  async getLastChangedAt(actorId: UUID, classId: UUID): Promise<string | null> {
    return getClassLastChangedAtWithPostgres(actorId, classId);
  }

  async openPreview(actorId: UUID, classId: UUID, archiveId: UUID): Promise<PrivateFile> {
    const target = await this.readPreviewTarget(actorId, classId, archiveId);
    const contentType = archiveEntrySchema.shape.fileType.safeParse(target.fileType);

    if (!contentType.success) {
      throw new ArchiveRepositoryError("INTERNAL_ERROR");
    }

    const permit = await acquireApplicationStreamPermit();

    if (!permit) {
      throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
    }

    try {
      const stream = await this.objectStore.open(target.objectKey);

      return {
        stream: wrapStreamWithPermit(stream, permit),
        size: target.fileSize,
        contentType: contentType.data,
        fileName: target.fileName,
      };
    } catch (cause) {
      permit.release();
      throw new ArchiveRepositoryError("STORAGE_UNAVAILABLE", { cause });
    }
  }

  private async readPreviewTarget(actorId: UUID, classId: UUID, archiveId: UUID) {
    try {
      return await withIdentityRlsContext(
        actorId,
        async (transaction) => {
          const [entry] = await transaction
            .select({
              objectKey: arsipDokumen.objectKey,
              fileName: arsipDokumen.fileName,
              fileSize: arsipDokumen.fileSize,
              fileType: arsipDokumen.fileType,
            })
            .from(arsipDokumen)
            .innerJoin(kelas, eq(kelas.id, arsipDokumen.kelasId))
            .where(and(eq(arsipDokumen.id, archiveId), eq(arsipDokumen.kelasId, classId)));

          if (!entry) {
            throw new ArchiveRepositoryError("NOT_FOUND");
          }

          const [pendingDelete] = await transaction
            .select({ id: arsipOperasi.id })
            .from(arsipOperasi)
            .where(
              and(
                eq(arsipOperasi.archiveId, archiveId),
                eq(arsipOperasi.kelasId, classId),
                eq(arsipOperasi.operation, "delete"),
                eq(arsipOperasi.state, "pending"),
              ),
            );

          if (pendingDelete) {
            throw new ArchiveRepositoryError("ARCHIVE_DELETE_PENDING");
          }

          return entry;
        },
        readOnlyTransactionOptions,
      );
    } catch (cause) {
      throw mapArchiveDatabaseError(cause);
    }
  }

  async listArchiveSummary(actorId: UUID, scope: ArchiveScope): Promise<ArchiveSummaryRow[]> {
    return listArchiveSummaryWithPostgres(actorId, scope);
  }

  async getCompleteness(actorId: UUID, scope: ArchiveScope): Promise<ArchiveCompleteness> {
    return getArchiveCompletenessWithPostgres(actorId, scope);
  }

  async getWorkspaceSummary(actorId: UUID, scope: ArchiveScope): Promise<ArchiveWorkspaceSummary> {
    return getWorkspaceSummaryWithPostgres(actorId, scope);
  }

  async getClassStatus(actorId: UUID, classId: UUID): Promise<ArchiveClassStatus> {
    return getClassStatusWithPostgres(actorId, classId);
  }
}
