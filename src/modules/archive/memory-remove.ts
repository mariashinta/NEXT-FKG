import {
  ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
  ArchiveObjectStoreError,
  ArchiveRepositoryError,
} from "./repository";
import type { ArchiveMutation, ArchiveObjectStore, DeleteArchiveInput, UUID } from "./types";
import type { MemoryArchiveEntryRecord, MemoryArchiveOperationRecord } from "./memory-upload";

type MemoryRemoveContext = {
  classIds: Set<UUID>;
  entries: MemoryArchiveEntryRecord[];
  operations: Map<UUID, MemoryArchiveOperationRecord>;
  hasPendingDeleteOperation(archiveId: UUID): boolean;
  objectStore: ArchiveObjectStore;
  nextTimestamp: () => string;
  recordClassChange: (classId: UUID, timestamp: string) => void;
};

type PreparedMemoryDelete =
  | { done: true; mutation: ArchiveMutation }
  | { done: false; isRetry: boolean; operation: MemoryArchiveOperationRecord };

function matchesDeleteOperation(
  operation: MemoryArchiveOperationRecord,
  actorId: UUID,
  input: DeleteArchiveInput,
): boolean {
  return (
    operation.operation === "delete" &&
    operation.kelasId.toLowerCase() === input.classId &&
    operation.actorId?.toLowerCase() === actorId.toLowerCase() &&
    operation.archiveId.toLowerCase() === input.archiveId
  );
}

function findOrCreatePendingDelete(
  context: MemoryRemoveContext,
  actorId: UUID,
  input: DeleteArchiveInput,
): PreparedMemoryDelete {
  const existing = context.operations.get(input.requestId);

  if (existing) {
    if (!matchesDeleteOperation(existing, actorId, input)) {
      throw new ArchiveRepositoryError("REQUEST_ID_CONFLICT");
    }

    if (existing.state === "succeeded") {
      return { done: true, mutation: { status: "completed", archiveId: existing.archiveId } };
    }

    if (existing.state === "failed") {
      return {
        done: true,
        mutation: {
          status: "failed",
          code: existing.lastErrorCode ?? "STORAGE_UNAVAILABLE",
          message: ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
        },
      };
    }

    return { done: false, isRetry: true, operation: existing };
  }

  if (!context.classIds.has(input.classId)) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  const entry = context.entries.find(
    (record) =>
      record.id.toLowerCase() === input.archiveId && record.classId.toLowerCase() === input.classId,
  );

  if (!entry) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  if (context.hasPendingDeleteOperation(input.archiveId)) {
    throw new ArchiveRepositoryError("CONFLICT");
  }

  const nowIso = new Date().toISOString();

  const operation: MemoryArchiveOperationRecord = {
    id: input.requestId,
    kelasId: input.classId,
    actorId,
    operation: "delete",
    archiveId: entry.id.toLowerCase(),
    jenisDokumen: entry.kind,
    objectKey: entry.objectKey,
    filename: null,
    contentType: null,
    sizeBytes: null,
    contentSha256: null,
    state: "pending",
    lastErrorCode: null,
    nextAttemptAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  context.operations.set(input.requestId, operation);

  return { done: false, isRetry: false, operation };
}

function commitMemoryDelete(
  context: MemoryRemoveContext,
  operation: MemoryArchiveOperationRecord,
): ArchiveMutation {
  const currentIndex = context.entries.findIndex(
    (record) =>
      record.id.toLowerCase() === operation.archiveId &&
      record.classId.toLowerCase() === operation.kelasId,
  );

  if (currentIndex >= 0) {
    context.entries.splice(currentIndex, 1);
  }

  const deletedAt = context.nextTimestamp();

  operation.state = "succeeded";
  operation.lastErrorCode = null;
  operation.nextAttemptAt = null;
  operation.updatedAt = deletedAt;
  context.recordClassChange(operation.kelasId, deletedAt);

  return { status: "completed", archiveId: operation.archiveId };
}

function keepDeletePending(
  operation: MemoryArchiveOperationRecord,
  errorCode: string,
): ArchiveMutation {
  const now = Date.now();
  operation.state = "pending";
  operation.lastErrorCode = errorCode;
  operation.nextAttemptAt = new Date(now + 30_000).toISOString();
  operation.updatedAt = new Date(now).toISOString();

  return { status: "pending", requestId: operation.id };
}

function markDeleteFailed(operation: MemoryArchiveOperationRecord): ArchiveMutation {
  operation.state = "failed";
  operation.lastErrorCode = "STORAGE_UNAVAILABLE";
  operation.nextAttemptAt = null;
  operation.updatedAt = new Date().toISOString();

  return {
    status: "failed",
    code: "STORAGE_UNAVAILABLE",
    message: ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
  };
}

export async function runMemoryArchiveRemove(
  context: MemoryRemoveContext,
  actorId: UUID,
  input: DeleteArchiveInput,
): Promise<ArchiveMutation> {
  const step = findOrCreatePendingDelete(context, actorId, input);

  if (step.done) return step.mutation;

  const { isRetry, operation } = step;

  if (isRetry) {
    try {
      const metadata = await context.objectStore.head(operation.objectKey);

      if (metadata === null) {
        return commitMemoryDelete(context, operation);
      }
    } catch (error) {
      const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

      return keepDeletePending(operation, code);
    }
  }

  try {
    await context.objectStore.delete(operation.objectKey);

    return commitMemoryDelete(context, operation);
  } catch (error) {
    if (
      error instanceof ArchiveObjectStoreError &&
      (error.code === "TIMEOUT" || error.code === "AMBIGUOUS")
    ) {
      return keepDeletePending(operation, error.code);
    }

    return markDeleteFailed(operation);
  }
}
