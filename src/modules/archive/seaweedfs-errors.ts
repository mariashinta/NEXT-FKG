import "server-only";
import { S3ServiceException } from "@aws-sdk/client-s3";
import { z } from "zod";
import { getStorageHttpStatus } from "@/server/storage/buckets";
import { ArchiveObjectStoreError } from "./repository";

const timeoutSignalNames = new Set([
  "TimeoutError",
  "AbortError",
  "ETIMEDOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_CONNECT_TIMEOUT",
]);

const interruptedSocketCodes = new Set(["ECONNRESET", "EPIPE", "UND_ERR_SOCKET"]);

const errorEnvelopeSchema = z
  .object({
    name: z.string().optional(),
    code: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

export type StorageOperation = "put" | "head" | "open" | "delete" | "checkBucket";

function collectErrorSignals(cause: unknown, signals: Set<string>, depth = 0): void {
  if (depth > 4 || !cause) return;

  const parsed = errorEnvelopeSchema.safeParse(cause);

  if (!parsed.success) return;

  if (parsed.data.name) signals.add(parsed.data.name);

  if (parsed.data.code) signals.add(parsed.data.code);

  if (parsed.data.cause !== undefined) {
    collectErrorSignals(parsed.data.cause, signals, depth + 1);
  }
}

function hasMatchingSignal(signals: Set<string>, targets: Set<string>): boolean {
  for (const signal of signals) {
    if (targets.has(signal)) return true;
  }

  return false;
}

function classifyS3HttpError(
  operation: StorageOperation,
  error: S3ServiceException,
): ArchiveObjectStoreError {
  const status = getStorageHttpStatus(error);

  if (status === 401 || status === 403) {
    return new ArchiveObjectStoreError("PERMISSION_DENIED", "Akses bucket arsip ditolak.", {
      cause: error,
    });
  }

  if (status === 404) {
    if (operation === "checkBucket" || error.name === "NoSuchBucket") {
      return new ArchiveObjectStoreError("BUCKET_UNAVAILABLE", "Bucket arsip tidak tersedia.", {
        cause: error,
      });
    }

    return new ArchiveObjectStoreError("OBJECT_NOT_FOUND", "Objek arsip tidak ditemukan.", {
      cause: error,
    });
  }

  if (status === 504) {
    return new ArchiveObjectStoreError("TIMEOUT", "Batas waktu layanan penyimpanan habis.", {
      cause: error,
    });
  }

  if (operation === "delete" && status !== undefined && status >= 500) {
    return new ArchiveObjectStoreError("AMBIGUOUS", "Hasil penghapusan objek belum pasti.", {
      cause: error,
    });
  }

  return new ArchiveObjectStoreError("STORAGE_UNAVAILABLE", "Layanan penyimpanan arsip gagal.", {
    cause: error,
  });
}

export function classifyStorageError(
  operation: StorageOperation,
  cause: unknown,
): ArchiveObjectStoreError {
  if (cause instanceof ArchiveObjectStoreError) return cause;

  const signals = new Set<string>();
  collectErrorSignals(cause, signals);

  if (hasMatchingSignal(signals, timeoutSignalNames)) {
    return new ArchiveObjectStoreError("TIMEOUT", "Batas waktu layanan penyimpanan habis.", {
      cause,
    });
  }

  if (cause instanceof Error && S3ServiceException.isInstance(cause)) {
    return classifyS3HttpError(operation, cause);
  }

  if (
    (operation === "put" || operation === "delete") &&
    hasMatchingSignal(signals, interruptedSocketCodes)
  ) {
    return new ArchiveObjectStoreError("AMBIGUOUS", "Respons layanan penyimpanan terputus.", {
      cause,
    });
  }

  return new ArchiveObjectStoreError("STORAGE_UNAVAILABLE", "Layanan penyimpanan tidak tersedia.", {
    cause,
  });
}
