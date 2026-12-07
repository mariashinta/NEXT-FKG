export const ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE =
  "Penghapusan berkas arsip gagal. Mulai permintaan hapus baru jika ingin mencoba lagi.";

export type { ArchiveHistoryRepository, ArchiveObjectStore, ArchiveRepository } from "./types";

export type ArchiveObjectStoreErrorCode =
  | "OBJECT_NOT_FOUND"
  | "TIMEOUT"
  | "AMBIGUOUS"
  | "PERMISSION_DENIED"
  | "BUCKET_UNAVAILABLE"
  | "STORAGE_UNAVAILABLE";

export class ArchiveObjectStoreError extends Error {
  constructor(
    readonly code: ArchiveObjectStoreErrorCode,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "ArchiveObjectStoreError";
  }
}

export type ArchiveRepositoryErrorCode =
  | "NOT_FOUND"
  | "CONFLICT"
  | "REQUEST_ID_CONFLICT"
  | "INVALID_TRANSITION"
  | "ARCHIVE_DELETE_PENDING"
  | "STORAGE_UNAVAILABLE"
  | "DEPENDENCY_UNAVAILABLE"
  | "INTERNAL_ERROR";

export class ArchiveRepositoryError extends Error {
  constructor(
    readonly code: ArchiveRepositoryErrorCode,
    options?: { cause?: unknown },
  ) {
    super(code, options);
    this.name = "ArchiveRepositoryError";
  }
}
