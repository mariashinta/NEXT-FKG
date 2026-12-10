import "server-only";
import { runWithApplicationWorkPermit } from "@/server/system/work-gate";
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
import type {
  ArchiveMutation,
  ArchiveObjectStore,
  ObjectMetadata,
  PreparedArchiveUpload,
  UUID,
} from "./types";

async function verifyExistingObject(
  actorId: UUID,
  objectStore: ArchiveObjectStore,
  operation: ActiveUploadOperation,
  input: PreparedArchiveUpload,
): Promise<ArchiveMutation | null> {
  let metadata: ObjectMetadata | null;

  try {
    metadata = await objectStore.head(operation.objectKey);
  } catch (error) {
    const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

    return recordPendingUploadState(actorId, operation.id, code);
  }

  if (
    metadata &&
    metadata.sizeBytes === operation.sizeBytes &&
    metadata.contentSha256 === operation.contentSha256
  ) {
    return commitPublishedUpload(actorId, operation.id, input);
  }

  return null;
}

export async function uploadArchiveWithPostgres(
  actorId: UUID,
  objectStore: ArchiveObjectStore,
  input: PreparedArchiveUpload,
): Promise<ArchiveMutation> {
  try {
    return await runWithApplicationWorkPermit(
      () =>
        withArchiveOperationLock(input.requestId, async () => {
          const step = await prepareUploadOperation(actorId, input);

          if (step.kind === "return") return step.mutation;

          if (step.isRetry) {
            const verified = await verifyExistingObject(
              actorId,
              objectStore,
              step.operation,
              input,
            );

            if (verified) return verified;
          }

          try {
            await objectStore.put(
              step.operation.objectKey,
              input.file,
              step.operation.contentSha256,
            );
          } catch (error) {
            if (
              error instanceof ArchiveObjectStoreError &&
              (error.code === "TIMEOUT" || error.code === "AMBIGUOUS")
            ) {
              return recordPendingUploadState(actorId, step.operation.id, error.code);
            }

            return recordFailedUploadState(actorId, step.operation.id);
          }

          return commitPublishedUpload(actorId, step.operation.id, input);
        }),
      () => {
        throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    );
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}
