import { csvDownload } from "@/modules/shared";
import { MemoryArchiveObjectStore } from "./memory-object-store";
import { runMemoryArchiveRemove } from "./memory-remove";
import { runMemoryArchiveUpload } from "./memory-upload";
import { mockArchiveCompleteness, mockPendingMutation } from "./mocks";
import { ArchiveRepositoryError } from "./repository";
import { archiveEntrySchema } from "./schemas";
import type { Download } from "@/modules/shared";
import type { MemoryArchiveEntryRecord, MemoryArchiveOperationRecord } from "./memory-upload";
import type {
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveMutation,
  ArchiveObjectStore,
  ArchiveRepository,
  ArchiveScope,
  ArchiveSummaryRow,
  DeleteArchiveInput,
  PreparedArchiveUpload,
  PrivateFile,
  UUID,
} from "./types";

export type { MemoryArchiveEntryRecord, MemoryArchiveOperationRecord } from "./memory-upload";

export type MemoryArchiveSeed = {
  classes?: { id: UUID }[];
  entries?: MemoryArchiveEntryRecord[];
  operations?: MemoryArchiveOperationRecord[];
  pendingDeleteArchiveIds?: UUID[];
  objectStore?: ArchiveObjectStore;
};

function compareEntriesNewestFirst(left: ArchiveEntry, right: ArchiveEntry): number {
  const timeDelta = Date.parse(right.createdAt) - Date.parse(left.createdAt);

  if (timeDelta !== 0) return timeDelta;

  return right.id.localeCompare(left.id);
}

function computeLatestTimestampMs(entries: MemoryArchiveEntryRecord[]): number {
  let latest = 0;

  for (const entry of entries) {
    const parsed = Date.parse(entry.createdAt);

    if (Number.isFinite(parsed) && parsed > latest) {
      latest = parsed;
    }
  }

  return latest;
}

export class MemoryArchiveRepository implements ArchiveRepository {
  private readonly classIds: Set<UUID>;
  private readonly entries: MemoryArchiveEntryRecord[];
  private readonly operations = new Map<UUID, MemoryArchiveOperationRecord>();
  private readonly operationLocks = new Map<UUID, Promise<void>>();
  private readonly pendingDeleteArchiveIds: Set<UUID>;
  private readonly objectStore: ArchiveObjectStore;
  private lastTimestampMs = 0;

  constructor(seed: MemoryArchiveSeed = {}) {
    this.classIds = new Set((seed.classes ?? []).map((record) => record.id.toLowerCase()));
    this.entries = [...(seed.entries ?? [])];
    this.pendingDeleteArchiveIds = new Set(
      (seed.pendingDeleteArchiveIds ?? []).map((id) => id.toLowerCase()),
    );
    this.objectStore = seed.objectStore ?? new MemoryArchiveObjectStore();
    this.lastTimestampMs = computeLatestTimestampMs(this.entries);

    for (const operation of seed.operations ?? []) {
      this.operations.set(operation.id.toLowerCase(), { ...operation });
    }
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

  async upload(actorId: UUID, input: PreparedArchiveUpload): Promise<ArchiveMutation> {
    return this.withOperationLock(input.requestId, () =>
      runMemoryArchiveUpload(
        {
          classIds: this.classIds,
          entries: this.entries,
          operations: this.operations,
          objectStore: this.objectStore,
          nextTimestamp: () => this.nextTimestamp(),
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
        },
        actorId,
        input,
      ),
    );
  }

  getOperation(_classId: UUID, requestId: UUID): ArchiveMutation {
    return mockPendingMutation(requestId);
  }

  async listHistory(_actorId: UUID, classId: UUID): Promise<ArchiveEntry[]> {
    const normalizedClassId = classId.toLowerCase();

    if (!this.classIds.has(normalizedClassId)) {
      throw new ArchiveRepositoryError("NOT_FOUND");
    }

    const matching: ArchiveEntry[] = [];

    for (const entry of this.entries) {
      if (entry.classId.toLowerCase() !== normalizedClassId) continue;

      matching.push(
        archiveEntrySchema.parse({
          id: entry.id,
          classId: entry.classId,
          kind: entry.kind,
          fileName: entry.fileName,
          fileSize: entry.fileSize,
          fileType: entry.fileType,
          uploadedBy: entry.uploadedBy,
          createdAt: entry.createdAt,
        }),
      );
    }

    return matching.sort(compareEntriesNewestFirst);
  }

  async openPreview(_actorId: UUID, classId: UUID, archiveId: UUID): Promise<PrivateFile> {
    const normalizedClassId = classId.toLowerCase();
    const normalizedArchiveId = archiveId.toLowerCase();

    if (!this.classIds.has(normalizedClassId)) {
      throw new ArchiveRepositoryError("NOT_FOUND");
    }

    const entry = this.entries.find(
      (record) =>
        record.id.toLowerCase() === normalizedArchiveId &&
        record.classId.toLowerCase() === normalizedClassId,
    );

    if (!entry) {
      throw new ArchiveRepositoryError("NOT_FOUND");
    }

    if (this.hasPendingDeleteOperation(normalizedArchiveId)) {
      throw new ArchiveRepositoryError("ARCHIVE_DELETE_PENDING");
    }

    try {
      const stream = await this.objectStore.open(entry.objectKey);

      return {
        stream,
        size: entry.fileSize,
        contentType: entry.fileType,
        fileName: entry.fileName,
      };
    } catch (cause) {
      throw new ArchiveRepositoryError("STORAGE_UNAVAILABLE", { cause });
    }
  }

  listArchiveSummary(_scope: ArchiveScope): ArchiveSummaryRow[] {
    return [];
  }

  getCompleteness(_scope: ArchiveScope): ArchiveCompleteness {
    return mockArchiveCompleteness();
  }

  exportArchiveSummary(_scope: ArchiveScope): Download {
    return csvDownload(
      "rekap-arsip.csv",
      "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n",
    );
  }
}
