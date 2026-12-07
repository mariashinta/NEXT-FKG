import "server-only";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  publishArchiveUploadInTransaction,
  recordFailedOperationState,
  recordPendingOperationState,
} from "./postgres-operation-outcomes";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "./upload-validation";
import type { ArchiveEntry, ArchiveMutation, UUID } from "./types";

export async function commitPublishedUpload(
  actorId: UUID,
  operationId: UUID,
  fallback: { fileName: string; fileType: ArchiveEntry["fileType"]; sizeBytes: number },
): Promise<ArchiveMutation> {
  return withIdentityRlsContext(actorId, (transaction) =>
    publishArchiveUploadInTransaction(transaction, operationId, fallback, true),
  );
}

export async function recordPendingUploadState(
  actorId: UUID,
  operationId: UUID,
  errorCode: string,
): Promise<ArchiveMutation> {
  return recordPendingOperationState(
    actorId,
    operationId,
    errorCode,
    ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  );
}

export async function recordFailedUploadState(
  actorId: UUID,
  operationId: UUID,
): Promise<ArchiveMutation> {
  return recordFailedOperationState(
    actorId,
    operationId,
    ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
    true,
  );
}
