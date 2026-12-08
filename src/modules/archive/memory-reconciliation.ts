import { ArchiveRepositoryError } from "./repository";
import type { MemoryArchiveEntryRecord, MemoryArchiveOperationRecord } from "./memory-upload";
import type { ArchiveReconciliationStore, ReconcilableOperation, UUID } from "./types";

type MemoryReconciliationContext = {
  entries: MemoryArchiveEntryRecord[];
  operations: Map<UUID, MemoryArchiveOperationRecord>;
  tryWithLock: ArchiveReconciliationStore["tryWithOperationLock"];
  nextTimestamp: () => string;
  recordClassChange: (classId: UUID, timestamp: string) => void;
};

function toReconcilableOperation(record: MemoryArchiveOperationRecord): ReconcilableOperation {
  const fallbackDate = new Date(0);

  return {
    id: record.id,
    kelasId: record.kelasId,
    actorId: record.actorId,
    operation: record.operation,
    archiveId: record.archiveId,
    jenisDokumen: record.jenisDokumen,
    objectKey: record.objectKey,
    filename: record.filename,
    contentType: record.contentType,
    sizeBytes: record.sizeBytes,
    contentSha256: record.contentSha256,
    state: record.state,
    lastErrorCode: record.lastErrorCode,
    nextAttemptAt: record.nextAttemptAt ? new Date(record.nextAttemptAt) : null,
    createdAt: record.createdAt ? new Date(record.createdAt) : fallbackDate,
    updatedAt: record.updatedAt ? new Date(record.updatedAt) : fallbackDate,
  };
}

function isDueAt(nextAttemptAt: string | null, nowMs: number, treatNullAsDue: boolean): boolean {
  if (nextAttemptAt === null) return treatNullAsDue;

  const scheduledMs = Date.parse(nextAttemptAt);

  return Number.isFinite(scheduledMs) && scheduledMs <= nowMs;
}

function hasEntryWithObjectKey(entries: MemoryArchiveEntryRecord[], objectKey: string): boolean {
  return entries.some((entry) => entry.objectKey === objectKey);
}

function requirePendingOperation(
  operations: Map<UUID, MemoryArchiveOperationRecord>,
  requestId: UUID,
): MemoryArchiveOperationRecord {
  const operation = operations.get(requestId.toLowerCase());

  if (!operation) throw new ArchiveRepositoryError("NOT_FOUND");

  if (operation.state !== "pending") throw new ArchiveRepositoryError("INVALID_TRANSITION");

  return operation;
}

export function createMemoryReconciliationStore(
  context: MemoryReconciliationContext,
): ArchiveReconciliationStore {
  return {
    async listDuePendingOperationIds(now: Date, limit: number): Promise<UUID[]> {
      const dueIds: UUID[] = [];
      const nowMs = now.getTime();

      for (const operation of context.operations.values()) {
        if (operation.state !== "pending") continue;

        if (!isDueAt(operation.nextAttemptAt, nowMs, true)) continue;

        dueIds.push(operation.id);

        if (dueIds.length >= limit) break;
      }

      return dueIds;
    },

    async listDueOrphanCleanupIds(now: Date, limit: number): Promise<UUID[]> {
      const dueIds: UUID[] = [];
      const nowMs = now.getTime();

      for (const operation of context.operations.values()) {
        if (operation.operation !== "upload" || operation.state !== "failed") continue;

        if (!isDueAt(operation.nextAttemptAt, nowMs, false)) continue;

        if (hasEntryWithObjectKey(context.entries, operation.objectKey)) continue;

        dueIds.push(operation.id);

        if (dueIds.length >= limit) break;
      }

      return dueIds;
    },

    tryWithOperationLock: context.tryWithLock,

    async loadOperation(requestId: UUID): Promise<ReconcilableOperation | null> {
      const record = context.operations.get(requestId.toLowerCase());

      return record ? toReconcilableOperation(record) : null;
    },

    async commitUploadSuccess(requestId: UUID, _now: Date): Promise<void> {
      const operation = requirePendingOperation(context.operations, requestId);

      if (!operation.filename || !operation.contentType || operation.sizeBytes === null) {
        throw new ArchiveRepositoryError("INTERNAL_ERROR");
      }

      const publishedAt = context.nextTimestamp();

      context.entries.push({
        id: operation.archiveId,
        classId: operation.kelasId,
        kind: operation.jenisDokumen,
        fileName: operation.filename,
        fileSize: operation.sizeBytes,
        fileType: operation.contentType,
        uploadedBy: operation.actorId,
        createdAt: publishedAt,
        objectKey: operation.objectKey,
      });
      operation.state = "succeeded";
      operation.lastErrorCode = null;
      operation.nextAttemptAt = null;
      operation.updatedAt = publishedAt;
      context.recordClassChange(operation.kelasId, publishedAt);
    },

    async commitDeleteSuccess(requestId: UUID, _now: Date): Promise<void> {
      const operation = requirePendingOperation(context.operations, requestId);

      const entryIndex = context.entries.findIndex(
        (entry) =>
          entry.id.toLowerCase() === operation.archiveId.toLowerCase() &&
          entry.classId.toLowerCase() === operation.kelasId.toLowerCase(),
      );

      if (entryIndex >= 0) {
        context.entries.splice(entryIndex, 1);
      }

      const deletedAt = context.nextTimestamp();

      operation.state = "succeeded";
      operation.lastErrorCode = null;
      operation.nextAttemptAt = null;
      operation.updatedAt = deletedAt;
      context.recordClassChange(operation.kelasId, deletedAt);
    },

    async reschedulePending(
      requestId: UUID,
      errorCode: string,
      nextAttemptAt: Date,
      now: Date,
    ): Promise<void> {
      const operation = requirePendingOperation(context.operations, requestId);
      operation.lastErrorCode = errorCode;
      operation.nextAttemptAt = nextAttemptAt.toISOString();
      operation.updatedAt = now.toISOString();
    },

    async markOperationFailed(
      requestId: UUID,
      errorCode: string,
      nextAttemptAt: Date | null,
      now: Date,
    ): Promise<void> {
      const operation = requirePendingOperation(context.operations, requestId);
      operation.state = "failed";
      operation.lastErrorCode = errorCode;
      operation.nextAttemptAt = nextAttemptAt ? nextAttemptAt.toISOString() : null;
      operation.updatedAt = now.toISOString();
    },

    async hasReferencedEntry(objectKey: string): Promise<boolean> {
      return hasEntryWithObjectKey(context.entries, objectKey);
    },

    async scheduleOrphanRecheck(requestId: UUID, nextAttemptAt: Date | null): Promise<void> {
      const operation = context.operations.get(requestId.toLowerCase());

      if (!operation) throw new ArchiveRepositoryError("NOT_FOUND");

      if (operation.state !== "failed") throw new ArchiveRepositoryError("INVALID_TRANSITION");

      operation.nextAttemptAt = nextAttemptAt ? nextAttemptAt.toISOString() : null;
    },
  };
}
