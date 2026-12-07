import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { arsipDokumen, arsipOperasi } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas } from "@/server/db/schema";
import { ArchiveRepositoryError } from "./repository";
import { archiveEntrySchema } from "./schemas";
import type {
  ArchiveEntry,
  ArchiveHistoryRepository,
  ArchiveObjectStore,
  PrivateFile,
  UUID,
} from "./types";

const databaseErrorEnvelopeSchema = z
  .object({
    code: z.string().optional(),
    message: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

const readOnlyTransactionOptions = {
  isolationLevel: "repeatable read",
  accessMode: "read only",
} as const;

const connectionErrorCodes = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "CONNECTION_ENDED",
  "57P01",
  "57P02",
  "57P03",
]);

function isDatabaseUnavailable(cause: unknown, depth = 0): boolean {
  if (depth > 4 || !cause) return false;

  const parsed = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!parsed.success) return false;

  const { code, message, cause: nested } = parsed.data;

  if (code && (connectionErrorCodes.has(code) || code.startsWith("08"))) {
    return true;
  }

  if (message && message.includes("DATABASE_URL")) {
    return true;
  }

  return isDatabaseUnavailable(nested, depth + 1);
}

function mapDatabaseError(cause: unknown): ArchiveRepositoryError {
  if (cause instanceof ArchiveRepositoryError) return cause;

  if (isDatabaseUnavailable(cause)) {
    return new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE", { cause });
  }

  return new ArchiveRepositoryError("INTERNAL_ERROR", { cause });
}

export class PostgresArchiveRepository implements ArchiveHistoryRepository {
  constructor(private readonly objectStore: ArchiveObjectStore) {}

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
      throw mapDatabaseError(cause);
    }
  }

  async openPreview(actorId: UUID, classId: UUID, archiveId: UUID): Promise<PrivateFile> {
    const target = await this.readPreviewTarget(actorId, classId, archiveId);
    const contentType = archiveEntrySchema.shape.fileType.safeParse(target.fileType);

    if (!contentType.success) {
      throw new ArchiveRepositoryError("INTERNAL_ERROR");
    }

    try {
      const stream = await this.objectStore.open(target.objectKey);

      return {
        stream,
        size: target.fileSize,
        contentType: contentType.data,
        fileName: target.fileName,
      };
    } catch (cause) {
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
      throw mapDatabaseError(cause);
    }
  }
}
