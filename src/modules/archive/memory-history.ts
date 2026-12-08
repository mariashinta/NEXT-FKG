import { ArchiveRepositoryError } from "./repository";
import { archiveEntrySchema } from "./schemas";
import type { MemoryArchiveEntryRecord } from "./memory-upload";
import type { ArchiveEntry, ArchiveObjectStore, PrivateFile, UUID } from "./types";

function compareEntriesNewestFirst(left: ArchiveEntry, right: ArchiveEntry): number {
  const timeDelta = Date.parse(right.createdAt) - Date.parse(left.createdAt);

  if (timeDelta !== 0) return timeDelta;

  return right.id.localeCompare(left.id);
}

export function listMemoryArchiveHistory(
  classIds: Set<UUID>,
  entries: MemoryArchiveEntryRecord[],
  classId: UUID,
): ArchiveEntry[] {
  const normalizedClassId = classId.toLowerCase();

  if (!classIds.has(normalizedClassId)) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  const matching: ArchiveEntry[] = [];

  for (const entry of entries) {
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

export async function openMemoryArchivePreview(
  classIds: Set<UUID>,
  entries: MemoryArchiveEntryRecord[],
  objectStore: ArchiveObjectStore,
  hasPendingDeleteOperation: (archiveId: UUID) => boolean,
  classId: UUID,
  archiveId: UUID,
): Promise<PrivateFile> {
  const normalizedClassId = classId.toLowerCase();
  const normalizedArchiveId = archiveId.toLowerCase();

  if (!classIds.has(normalizedClassId)) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  const entry = entries.find(
    (record) =>
      record.id.toLowerCase() === normalizedArchiveId &&
      record.classId.toLowerCase() === normalizedClassId,
  );

  if (!entry) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  if (hasPendingDeleteOperation(normalizedArchiveId)) {
    throw new ArchiveRepositoryError("ARCHIVE_DELETE_PENDING");
  }

  try {
    const stream = await objectStore.open(entry.objectKey);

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
