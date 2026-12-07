import "server-only";
import { mapArchiveDatabaseError } from "./postgres-errors";
import { withArchiveOperationLock } from "./postgres-operation-lock";
import { prepareUploadOperation } from "./postgres-upload-journal";
import type { ActiveUploadOperation } from "./postgres-upload-journal";
import {
  commitPublishedUpload,
  recordFailedUploadState,
  recordPendingUploadState,
} from "./postgres-upload-outcomes";
import { ArchiveObjectStoreError, ArchiveRepositoryError } from "./repository";
import type { ArchiveMutation, ArchiveObjectStore, PreparedArchiveUpload, UUID } from "./types";

async function verifyExistingObject(
  actorId: UUID,
  objectStore: ArchiveObjectStore,
  operation: ActiveUploadOperation,
  input: PreparedArchiveUpload,
): Promise<ArchiveMutation | null> {
  try {
    const metadata = await objectStore.head(operation.objectKey);

    if (
      metadata &&
      metadata.sizeBytes === operation.sizeBytes &&
      metadata.contentSha256 === operation.contentSha256
    ) {
      return await commitPublishedUpload(actorId, operation.id, input);
    }

    return null;
  } catch (error) {
    if (error instanceof ArchiveRepositoryError) throw error;

    const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

    return recordPendingUploadState(actorId, operation.id, code);
  }
}

export async function uploadArchiveWithPostgres(
  actorId: UUID,
  objectStore: ArchiveObjectStore,
  input: PreparedArchiveUpload,
): Promise<ArchiveMutation> {
  try {
    return await withArchiveOperationLock(input.requestId, async () => {
      const step = await prepareUploadOperation(actorId, input);

      if (step.kind === "return") return step.mutation;

      if (step.isRetry) {
        const verified = await verifyExistingObject(actorId, objectStore, step.operation, input);

        if (verified) return verified;
      }

      try {
        await objectStore.put(step.operation.objectKey, input.file, step.operation.contentSha256);

        return await commitPublishedUpload(actorId, step.operation.id, input);
      } catch (error) {
        if (error instanceof ArchiveRepositoryError) throw error;

        if (
          error instanceof ArchiveObjectStoreError &&
          (error.code === "TIMEOUT" || error.code === "AMBIGUOUS")
        ) {
          return recordPendingUploadState(actorId, step.operation.id, error.code);
        }

        return recordFailedUploadState(actorId, step.operation.id);
      }
    });
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}
