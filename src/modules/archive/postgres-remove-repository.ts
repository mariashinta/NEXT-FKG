import "server-only";
import { runWithApplicationWorkPermit } from "@/server/system/work-gate";
import { mapArchiveDatabaseError } from "./postgres-errors";
import { withArchiveOperationLock } from "./postgres-operation-lock";
import { prepareDeleteOperation, type ActiveDeleteOperation } from "./postgres-remove-journal";
import {
  commitDeletedArchive,
  recordFailedDeleteState,
  recordPendingDeleteState,
} from "./postgres-remove-outcomes";
import { ArchiveObjectStoreError, ArchiveRepositoryError } from "./repository";
import type { ArchiveMutation, ArchiveObjectStore, DeleteArchiveInput, UUID } from "./types";

async function resolveRetryBeforeDelete(
  actorId: UUID,
  objectStore: ArchiveObjectStore,
  operation: ActiveDeleteOperation,
): Promise<ArchiveMutation | null> {
  try {
    const metadata = await objectStore.head(operation.objectKey);

    if (metadata === null) {
      return commitDeletedArchive(actorId, operation.id);
    }

    return null;
  } catch (error) {
    const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

    return recordPendingDeleteState(actorId, operation.id, code);
  }
}

async function deleteObjectAndCommit(
  actorId: UUID,
  objectStore: ArchiveObjectStore,
  operation: ActiveDeleteOperation,
): Promise<ArchiveMutation> {
  try {
    await objectStore.delete(operation.objectKey);
  } catch (error) {
    if (
      error instanceof ArchiveObjectStoreError &&
      (error.code === "TIMEOUT" || error.code === "AMBIGUOUS")
    ) {
      return recordPendingDeleteState(actorId, operation.id, error.code);
    }

    return recordFailedDeleteState(actorId, operation.id);
  }

  return commitDeletedArchive(actorId, operation.id);
}

export async function removeArchiveWithPostgres(
  actorId: UUID,
  objectStore: ArchiveObjectStore,
  input: DeleteArchiveInput,
): Promise<ArchiveMutation> {
  try {
    return await runWithApplicationWorkPermit(
      () =>
        withArchiveOperationLock(input.requestId, async () => {
          const step = await prepareDeleteOperation(actorId, input);

          if (step.kind === "return") return step.mutation;

          if (step.isRetry) {
            const verified = await resolveRetryBeforeDelete(actorId, objectStore, step.operation);

            if (verified) return verified;
          }

          return deleteObjectAndCommit(actorId, objectStore, step.operation);
        }),
      () => {
        throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    );
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}
