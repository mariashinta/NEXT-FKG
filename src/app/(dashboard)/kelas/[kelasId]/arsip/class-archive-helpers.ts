import type { ArchiveEntry, ArchiveKind, ArchiveStatus, UUID } from "@/modules/archive/client";
import {
  countCompletedKinds,
  sanitizeArchiveFileName,
  toArchiveStatus,
  validateArchiveFileMetadata,
} from "@/modules/archive/client";
import type { ArchiveKindFilter, PendingArchiveUpload } from "./class-archive-types";

const timestampFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export type DerivedArchiveStatusSummary = {
  dhk: ArchiveStatus;
  dhun: ArchiveStatus;
  completedKinds: 0 | 1 | 2;
  lastChangedAt: string | null;
};

function compareEntriesNewestFirst(left: ArchiveEntry, right: ArchiveEntry): number {
  const leftMs = Date.parse(left.createdAt);
  const rightMs = Date.parse(right.createdAt);

  if (Number.isFinite(leftMs) && Number.isFinite(rightMs) && leftMs !== rightMs) {
    return rightMs - leftMs;
  }

  return right.id.localeCompare(left.id);
}

export function selectClassArchiveEntries(
  entries: ArchiveEntry[],
  classId: UUID,
  kindFilter: ArchiveKindFilter = "semua",
): ArchiveEntry[] {
  const targetClassId = classId.toLowerCase();
  const matching: ArchiveEntry[] = [];

  for (const entry of entries) {
    if (entry.classId.toLowerCase() !== targetClassId) continue;

    if (kindFilter !== "semua" && entry.kind !== kindFilter) continue;

    matching.push(entry);
  }

  return matching.sort(compareEntriesNewestFirst);
}

export function deriveArchiveStatusSummary(
  entries: ArchiveEntry[],
  classId: UUID,
  persistedLastChangedAt: string | null = null,
): DerivedArchiveStatusSummary {
  const classEntries = selectClassArchiveEntries(entries, classId);
  const hasDhk = classEntries.some((entry) => entry.kind === "dhk");
  const hasDhun = classEntries.some((entry) => entry.kind === "dhun");
  const dhk = toArchiveStatus(hasDhk);
  const dhun = toArchiveStatus(hasDhun);

  return {
    dhk,
    dhun,
    completedKinds: countCompletedKinds(dhk, dhun),
    lastChangedAt: persistedLastChangedAt,
  };
}

export function formatArchiveStatusLabel(status: ArchiveStatus): string {
  return status === "sudah_unggah" ? "Sudah Unggah" : "Menunggu";
}

export function formatArchiveKindLabel(kind: ArchiveKind): string {
  return kind === "dhk" ? "DHK" : "DHUN";
}

export function formatArchiveFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatArchiveTimestamp(isoTimestamp: string | null): string {
  if (!isoTimestamp) return "—";

  const timestampMs = Date.parse(isoTimestamp);

  if (!Number.isFinite(timestampMs)) return "—";

  return timestampFormatter.format(new Date(timestampMs));
}

export function validateSelectedArchiveFile(file: File): string | null {
  const validation = validateArchiveFileMetadata(file);

  return validation.ok ? null : validation.message;
}

export function createLocalPreviewEntry(
  classId: UUID,
  kind: ArchiveKind,
  file: File,
  archiveId: UUID,
): ArchiveEntry {
  const metadata = validateArchiveFileMetadata(file);

  const fileName = metadata.ok
    ? metadata.data.fileName
    : sanitizeArchiveFileName(file.name) || "arsip.pdf";

  const fileType = metadata.ok ? metadata.data.fileType : "application/pdf";

  return {
    id: archiveId,
    classId: classId.toLowerCase(),
    kind,
    fileName,
    fileSize: file.size,
    fileType,
    uploadedBy: null,
    createdAt: new Date().toISOString(),
  };
}

export function prependArchiveEntry(
  entries: ArchiveEntry[],
  nextEntry: ArchiveEntry,
): ArchiveEntry[] {
  const remaining = entries.filter((item) => item.id !== nextEntry.id);

  return [nextEntry, ...remaining];
}

export function removeArchiveEntryById(entries: ArchiveEntry[], archiveId: UUID): ArchiveEntry[] {
  const targetId = archiveId.toLowerCase();

  return entries.filter((item) => item.id.toLowerCase() !== targetId);
}

export function buildPendingArchiveEntry(
  classId: UUID,
  pending: PendingArchiveUpload,
  archiveId: UUID,
): ArchiveEntry {
  return {
    id: archiveId,
    classId: classId.toLowerCase(),
    kind: pending.kind,
    fileName: pending.fileName,
    fileSize: pending.fileSize,
    fileType: pending.fileType,
    uploadedBy: null,
    createdAt: new Date().toISOString(),
  };
}

export type UncertainArchiveUpload = {
  classId: UUID;
  kind: ArchiveKind;
  file: File;
  requestId: UUID;
};

export type UncertainArchiveDelete = {
  classId: UUID;
  archiveId: UUID;
  requestId: UUID;
};

export function resolveUploadRequestId(
  uncertainUpload: UncertainArchiveUpload | null,
  classId: UUID,
  kind: ArchiveKind,
  file: File,
): UUID {
  if (
    uncertainUpload &&
    uncertainUpload.classId === classId &&
    uncertainUpload.kind === kind &&
    uncertainUpload.file === file
  ) {
    return uncertainUpload.requestId;
  }

  return globalThis.crypto.randomUUID();
}

export function resolveDeleteRequestId(
  uncertainDelete: UncertainArchiveDelete | null,
  classId: UUID,
  archiveId: UUID,
): UUID {
  if (
    uncertainDelete &&
    uncertainDelete.classId.toLowerCase() === classId.toLowerCase() &&
    uncertainDelete.archiveId.toLowerCase() === archiveId.toLowerCase()
  ) {
    return uncertainDelete.requestId;
  }

  return globalThis.crypto.randomUUID();
}
