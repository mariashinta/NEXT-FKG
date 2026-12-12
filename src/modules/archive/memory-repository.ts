import { listMemoryArchiveHistory, openMemoryArchivePreview } from "./memory-history";
import { MemoryArchiveObjectStore } from "./memory-object-store";
import { createMemoryReconciliationStore } from "./memory-reconciliation";
import { runMemoryArchiveRemove } from "./memory-remove";
import {
  buildMemoryArchiveClassState,
  getMemoryArchiveCompleteness,
  getMemoryClassLastChangedAt,
  getMemoryClassStatus,
  getMemoryWorkspaceSummary,
  listMemoryArchiveSummary,
  type MemoryArchiveClassRecord,
  type MemoryArchiveClassSeed,
} from "./memory-summary";
import { runMemoryArchiveUpload } from "./memory-upload";
import { mapJournalStateToMutation } from "./operation-outcomes";
import { ArchiveRepositoryError } from "./repository";
import type { MemoryArchiveEntryRecord, MemoryArchiveOperationRecord } from "./memory-upload";
import type {
  ArchiveClassStatus,
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveMutation,
  ArchiveObjectStore,
  ArchiveReconciliationLockResult,
  ArchiveReconciliationStore,
  ArchiveRepository,
  ArchiveScope,
  ArchiveSummaryRow,
  ArchiveWorkspaceSummary,
  DeleteArchiveInput,
  PreparedArchiveUpload,
  PrivateFile,
  ReconcilableOperation,
  UUID,
} from "./types";

export type { MemoryArchiveEntryRecord, MemoryArchiveOperationRecord } from "./memory-upload";

export type { MemoryArchiveClassSeed } from "./memory-summary";

export type MemoryArchiveSeed = {
  classes?: MemoryArchiveClassSeed[];
  entries?: MemoryArchiveEntryRecord[];
  operations?: MemoryArchiveOperationRecord[];
  pendingDeleteArchiveIds?: UUID[];
  objectStore?: ArchiveObjectStore;
};

function computeLatestTimestampMs(timestamps: Iterable<string>): number {
  let latest = 0;

  for (const timestamp of timestamps) {
    const parsed = Date.parse(timestamp);

    if (Number.isFinite(parsed) && parsed > latest) {
      latest = parsed;
    }
  }

  return latest;
}

export class MemoryArchiveRepository implements ArchiveRepository, ArchiveReconciliationStore {
  private readonly classIds: Set<UUID>;
  private readonly classes: Map<UUID, MemoryArchiveClassRecord>;
  private readonly lastChangedByClass: Map<UUID, string>;
  private readonly entries: MemoryArchiveEntryRecord[];
  private readonly operations = new Map<UUID, MemoryArchiveOperationRecord>();
  private readonly operationLocks = new Map<UUID, Promise<void>>();
  private readonly pendingDeleteArchiveIds: Set<UUID>;
  private readonly objectStore: ArchiveObjectStore;
  private readonly reconciliationStore: ArchiveReconciliationStore;
  private lastTimestampMs = 0;

  constructor(seed: MemoryArchiveSeed = {}) {
    const classState = buildMemoryArchiveClassState(seed.classes ?? [], seed.entries ?? []);
    this.classes = classState.classes;
    this.lastChangedByClass = classState.lastChangedByClass;
    this.classIds = new Set(this.classes.keys());
    this.entries = [...(seed.entries ?? [])];
    this.pendingDeleteArchiveIds = new Set(
      (seed.pendingDeleteArchiveIds ?? []).map((id) => id.toLowerCase()),
    );
    this.objectStore = seed.objectStore ?? new MemoryArchiveObjectStore();
    this.lastTimestampMs = Math.max(
      computeLatestTimestampMs(this.entries.map((entry) => entry.createdAt)),
      computeLatestTimestampMs(this.lastChangedByClass.values()),
    );

    for (const operation of seed.operations ?? []) {
      this.operations.set(operation.id.toLowerCase(), { ...operation });
    }

    this.reconciliationStore = createMemoryReconciliationStore({
      entries: this.entries,
      operations: this.operations,
      tryWithLock: (requestId, work) => this.tryWithOperationLock(requestId, work),
      nextTimestamp: () => this.nextTimestamp(),
      recordClassChange: (classId, timestamp) => this.recordClassChange(classId, timestamp),
    });
  }

  private recordClassChange(classId: UUID, timestamp: string): void {
    this.lastChangedByClass.set(classId.toLowerCase(), timestamp);
  }

  private nextTimestamp(): string {
    this.lastTimestampMs = Math.max(Date.now(), this.lastTimestampMs + 1);

    return new Date(this.lastTimestampMs).toISOString();
  }

  private hasPendingDeleteOperation(archiveId: UUID): boolean {
    const normalizedArchiveId = archiveId.toLowerCase();

    if (this.pendingDeleteArchiveIds.has(normalizedArchiveId)) return true;

    for (const operation of this.operations.values()) {
      if (
        operation.operation === "delete" &&
        operation.state === "pending" &&
        operation.archiveId.toLowerCase() === normalizedArchiveId
      ) {
        return true;
      }
    }

    return false;
  }

  private async withOperationLock<T>(requestId: UUID, work: () => Promise<T>): Promise<T> {
    const previous = this.operationLocks.get(requestId) ?? Promise.resolve();
    let releaseLock: () => void = () => {};

    const current = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    const tail = previous.then(() => current);
    this.operationLocks.set(requestId, tail);
    await previous;

    try {
      return await work();
    } finally {
      releaseLock();

      if (this.operationLocks.get(requestId) === tail) {
        this.operationLocks.delete(requestId);
      }
    }
  }

  async tryWithOperationLock<T>(
    requestId: UUID,
    work: () => Promise<T>,
  ): Promise<ArchiveReconciliationLockResult<T>> {
    const normalizedId = requestId.toLowerCase();

    if (this.operationLocks.has(normalizedId)) {
      return { acquired: false };
    }

    const value = await this.withOperationLock(normalizedId, work);

    return { acquired: true, value };
  }

  listDuePendingOperationIds(now: Date, limit: number): Promise<UUID[]> {
    return this.reconciliationStore.listDuePendingOperationIds(now, limit);
  }

  listDueOrphanCleanupIds(now: Date, limit: number): Promise<UUID[]> {
    return this.reconciliationStore.listDueOrphanCleanupIds(now, limit);
  }

  loadOperation(requestId: UUID): Promise<ReconcilableOperation | null> {
    return this.reconciliationStore.loadOperation(requestId);
  }

  commitUploadSuccess(requestId: UUID, now: Date): Promise<void> {
    return this.reconciliationStore.commitUploadSuccess(requestId, now);
  }

  commitDeleteSuccess(requestId: UUID, now: Date): Promise<void> {
    return this.reconciliationStore.commitDeleteSuccess(requestId, now);
  }

  reschedulePending(
    requestId: UUID,
    errorCode: string,
    nextAttemptAt: Date,
    now: Date,
  ): Promise<void> {
    return this.reconciliationStore.reschedulePending(requestId, errorCode, nextAttemptAt, now);
  }

  markOperationFailed(
    requestId: UUID,
    errorCode: string,
    nextAttemptAt: Date | null,
    now: Date,
  ): Promise<void> {
    return this.reconciliationStore.markOperationFailed(requestId, errorCode, nextAttemptAt, now);
  }

  hasReferencedEntry(objectKey: string): Promise<boolean> {
    return this.reconciliationStore.hasReferencedEntry(objectKey);
  }

  scheduleOrphanRecheck(requestId: UUID, nextAttemptAt: Date | null): Promise<void> {
    return this.reconciliationStore.scheduleOrphanRecheck(requestId, nextAttemptAt);
  }

  async upload(actorId: UUID, input: PreparedArchiveUpload): Promise<ArchiveMutation> {
    return this.withOperationLock(input.requestId, () =>
      runMemoryArchiveUpload(
        {
          classIds: this.classIds,
          entries: this.entries,
          operations: this.operations,
          objectStore: this.objectStore,
          nextTimestamp: () => this.nextTimestamp(),
          recordClassChange: (classId, timestamp) => this.recordClassChange(classId, timestamp),
        },
        actorId,
        input,
      ),
    );
  }

  async remove(actorId: UUID, input: DeleteArchiveInput): Promise<ArchiveMutation> {
    return this.withOperationLock(input.requestId, () =>
      runMemoryArchiveRemove(
        {
          classIds: this.classIds,
          entries: this.entries,
          operations: this.operations,
          hasPendingDeleteOperation: (archiveId) => this.hasPendingDeleteOperation(archiveId),
          objectStore: this.objectStore,
          nextTimestamp: () => this.nextTimestamp(),
          recordClassChange: (classId, timestamp) => this.recordClassChange(classId, timestamp),
        },
        actorId,
        input,
      ),
    );
  }

  async getOperation(actorId: UUID, classId: UUID, requestId: UUID): Promise<ArchiveMutation> {
    const normalizedClassId = classId.toLowerCase();
    const normalizedActorId = actorId.toLowerCase();
    const operation = this.operations.get(requestId.toLowerCase());

    if (
      !operation ||
      operation.kelasId.toLowerCase() !== normalizedClassId ||
      operation.actorId?.toLowerCase() !== normalizedActorId
    ) {
      throw new ArchiveRepositoryError("NOT_FOUND");
    }

    return mapJournalStateToMutation(operation);
  }

  async listHistory(_actorId: UUID, classId: UUID): Promise<ArchiveEntry[]> {
    return listMemoryArchiveHistory(this.classIds, this.entries, classId);
  }

  async getLastChangedAt(_actorId: UUID, classId: UUID): Promise<string | null> {
    return getMemoryClassLastChangedAt(this.classIds, this.lastChangedByClass, classId);
  }

  async openPreview(_actorId: UUID, classId: UUID, archiveId: UUID): Promise<PrivateFile> {
    return openMemoryArchivePreview(
      this.classIds,
      this.entries,
      this.objectStore,
      (id) => this.hasPendingDeleteOperation(id),
      classId,
      archiveId,
    );
  }

  async listArchiveSummary(_actorId: UUID, scope: ArchiveScope): Promise<ArchiveSummaryRow[]> {
    return listMemoryArchiveSummary(this.classes, this.entries, this.lastChangedByClass, scope);
  }

  async getCompleteness(_actorId: UUID, scope: ArchiveScope): Promise<ArchiveCompleteness> {
    return getMemoryArchiveCompleteness(this.classes, this.entries, this.lastChangedByClass, scope);
  }

  async getWorkspaceSummary(_actorId: UUID, scope: ArchiveScope): Promise<ArchiveWorkspaceSummary> {
    return getMemoryWorkspaceSummary(this.classes, this.entries, this.lastChangedByClass, scope);
  }

  async getClassStatus(_actorId: UUID, classId: UUID): Promise<ArchiveClassStatus> {
    return getMemoryClassStatus(this.classes, this.entries, classId);
  }
}
