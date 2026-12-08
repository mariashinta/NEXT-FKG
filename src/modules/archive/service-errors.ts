import { failure } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { z } from "zod";
import { ArchiveRepositoryError } from "./repository";

const repositoryErrorMessages: Record<ArchiveRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas atau berkas arsip tidak ditemukan.",
  CONFLICT: "Penghapusan berkas arsip ini sedang berlangsung.",
  REQUEST_ID_CONFLICT: "ID permintaan arsip sudah dipakai untuk operasi atau sasaran lain.",
  INVALID_TRANSITION: "Transisi status operasi arsip tidak sah.",
  ARCHIVE_DELETE_PENDING: "Penghapusan berkas arsip sedang diperiksa.",
  STORAGE_UNAVAILABLE: "Berkas arsip tidak dapat dibuka. Coba lagi.",
  DEPENDENCY_UNAVAILABLE: "Arsip belum dapat dimuat. Coba lagi.",
  INTERNAL_ERROR: "Arsip belum dapat diproses. Coba lagi.",
};

export function invalidInput<T>(error: z.ZodError, message: string): Result<T> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
      issues: error.issues.map((issue) => ({
        field: issue.path.map(String).join(".") || "input",
        message: issue.message,
      })),
    },
  };
}

export function mapRepositoryError<T>(cause: unknown): Result<T> {
  const code = cause instanceof ArchiveRepositoryError ? cause.code : "INTERNAL_ERROR";

  return failure(code, repositoryErrorMessages[code]);
}
