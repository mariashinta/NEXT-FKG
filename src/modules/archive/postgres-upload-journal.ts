import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { arsipOperasi } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas } from "@/server/db/schema";
import {
  archiveRetryDelayMs,
  findLockedOperationRow,
  type PendingOperationRow,
} from "./postgres-operation-journal";
import { ArchiveRepositoryError } from "./repository";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "./upload-validation";
import type { ArchiveMutation, PreparedArchiveUpload, UUID } from "./types";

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
    const nextAttemptAt = new Date(Date.now() + archiveRetryDelayMs);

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
