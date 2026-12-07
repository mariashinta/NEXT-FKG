import { csvDownload } from "@/modules/shared";
import { MemoryArchiveObjectStore } from "./memory-object-store";
import { mockArchiveCompleteness, mockPendingMutation } from "./mocks";
import { ArchiveRepositoryError } from "./repository";
import { archiveEntrySchema } from "./schemas";
import type { Download } from "@/modules/shared";
import type {
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveMutation,
  ArchiveObjectStore,
  ArchiveRepository,
  ArchiveScope,
  ArchiveSummaryRow,
  PrivateFile,
  UUID,
} from "./types";

export type MemoryArchiveEntryRecord = ArchiveEntry & { objectKey: string };

export type MemoryArchiveSeed = {
  classes?: { id: UUID }[];
  entries?: MemoryArchiveEntryRecord[];
  pendingDeleteArchiveIds?: UUID[];
  objectStore?: ArchiveObjectStore;
};

function compareEntriesNewestFirst(left: ArchiveEntry, right: ArchiveEntry): number {
  const timeDelta = Date.parse(right.createdAt) - Date.parse(left.createdAt);

  if (timeDelta !== 0) return timeDelta;

  return right.id.localeCompare(left.id);
}

export class MemoryArchiveRepository implements ArchiveRepository {
  private readonly classIds: Set<UUID>;
  private readonly entries: MemoryArchiveEntryRecord[];
  private readonly pendingDeleteArchiveIds: Set<UUID>;
  private readonly objectStore: ArchiveObjectStore;

  constructor(seed: MemoryArchiveSeed = {}) {
    this.classIds = new Set((seed.classes ?? []).map((record) => record.id.toLowerCase()));
    this.entries = [...(seed.entries ?? [])];
    this.pendingDeleteArchiveIds = new Set(
      (seed.pendingDeleteArchiveIds ?? []).map((id) => id.toLowerCase()),
    );
    this.objectStore = seed.objectStore ?? new MemoryArchiveObjectStore();
  }

  upload(input: {
    classId: UUID;
    kind: "dhk" | "dhun";
    requestId: UUID;
    file: File;
  }): ArchiveMutation {
    return mockPendingMutation(input.requestId);
  }

  remove(input: { classId: UUID; archiveId: UUID; requestId: UUID }): ArchiveMutation {
    return mockPendingMutation(input.requestId);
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

    if (this.pendingDeleteArchiveIds.has(normalizedArchiveId)) {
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
