import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { arsipOperasi } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas } from "@/server/db/schema";
import { ArchiveRepositoryError } from "./repository";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "./upload-validation";
import type { ArchiveKind, ArchiveMutation, PreparedArchiveUpload, UUID } from "./types";

export const uploadRetryDelayMs = 30_000;

export type PendingOperationRow = {
  id: UUID;
  kelasId: UUID;
  actorId: UUID | null;
  operation: "upload" | "delete";
  archiveId: UUID;
  jenisDokumen: ArchiveKind;
  objectKey: string;
  filename: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  contentSha256: string | null;
  state: "pending" | "succeeded" | "failed";
  lastErrorCode: string | null;
};

export type ActiveUploadOperation = {
  id: UUID;
  archiveId: UUID;
  objectKey: string;
  sizeBytes: number;
  contentSha256: string;
};

export type PreparedUploadStep =
  | { kind: "return"; mutation: ArchiveMutation }
  | { kind: "execute"; isRetry: boolean; operation: ActiveUploadOperation };

const operationColumns = {
  id: arsipOperasi.id,
  kelasId: arsipOperasi.kelasId,
  actorId: arsipOperasi.actorId,
  operation: arsipOperasi.operation,
  archiveId: arsipOperasi.archiveId,
  jenisDokumen: arsipOperasi.jenisDokumen,
  objectKey: arsipOperasi.objectKey,
  filename: arsipOperasi.filename,
  contentType: arsipOperasi.contentType,
  sizeBytes: arsipOperasi.sizeBytes,
  contentSha256: arsipOperasi.contentSha256,
  state: arsipOperasi.state,
  lastErrorCode: arsipOperasi.lastErrorCode,
};

export async function findLockedOperationRow(
  transaction: DatabaseTransaction,
  operationId: UUID,
): Promise<PendingOperationRow | null> {
  const [row] = await transaction
    .select(operationColumns)
    .from(arsipOperasi)
    .where(eq(arsipOperasi.id, operationId))
    .for("update");

  return row ?? null;
}

export async function requireLockedOperationRow(
  transaction: DatabaseTransaction,
  operationId: UUID,
): Promise<PendingOperationRow> {
  const row = await findLockedOperationRow(transaction, operationId);

  if (!row) throw new ArchiveRepositoryError("INTERNAL_ERROR");

  return row;
}

function matchesUploadOperation(
  existing: PendingOperationRow,
  actorId: UUID,
  input: PreparedArchiveUpload,
): boolean {
  return (
    existing.operation === "upload" &&
    existing.kelasId === input.classId &&
    existing.actorId === actorId &&
    existing.jenisDokumen === input.kind &&
    existing.contentSha256 === input.contentSha256 &&
    existing.sizeBytes === input.sizeBytes &&
    existing.contentType === input.fileType
  );
}

function mapExistingOperationStep(
  existing: PendingOperationRow,
  input: PreparedArchiveUpload,
): PreparedUploadStep {
  if (existing.state === "succeeded") {
    return { kind: "return", mutation: { status: "completed", archiveId: existing.archiveId } };
  }

  if (existing.state === "failed") {
    return {
      kind: "return",
      mutation: {
        status: "failed",
        code: existing.lastErrorCode ?? "STORAGE_UNAVAILABLE",
        message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    };
  }

  return {
    kind: "execute",
    isRetry: true,
    operation: {
      id: existing.id,
      archiveId: existing.archiveId,
      objectKey: existing.objectKey,
      sizeBytes: existing.sizeBytes ?? input.sizeBytes,
      contentSha256: existing.contentSha256 ?? input.contentSha256,
    },
  };
}

export async function prepareUploadOperation(
  actorId: UUID,
  input: PreparedArchiveUpload,
): Promise<PreparedUploadStep> {
  return withIdentityRlsContext(actorId, async (transaction) => {
    const existing = await findLockedOperationRow(transaction, input.requestId);

    if (existing) {
      if (!matchesUploadOperation(existing, actorId, input)) {
        throw new ArchiveRepositoryError("REQUEST_ID_CONFLICT");
      }

      return mapExistingOperationStep(existing, input);
    }

    const [classRow] = await transaction
      .select({ id: kelas.id })
      .from(kelas)
      .where(eq(kelas.id, input.classId));

    if (!classRow) {
      throw new ArchiveRepositoryError("NOT_FOUND");
    }

    const archiveId = randomUUID();
    const nextAttemptAt = new Date(Date.now() + uploadRetryDelayMs);

    await transaction.insert(arsipOperasi).values({
      id: input.requestId,
      kelasId: input.classId,
      actorId,
      operation: "upload",
      archiveId,
      jenisDokumen: input.kind,
      objectKey: input.objectKey,
      filename: input.fileName,
      contentType: input.fileType,
      sizeBytes: input.sizeBytes,
      contentSha256: input.contentSha256,
      state: "pending",
      lastErrorCode: null,
      nextAttemptAt,
    });

    return {
      kind: "execute",
      isRetry: false,
      operation: {
        id: input.requestId,
        archiveId,
        objectKey: input.objectKey,
        sizeBytes: input.sizeBytes,
        contentSha256: input.contentSha256,
      },
    };
  });
}
