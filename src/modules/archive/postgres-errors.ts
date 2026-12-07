import "server-only";
import { z } from "zod";
import { ArchiveRepositoryError } from "./repository";

const databaseErrorEnvelopeSchema = z
  .object({
    code: z.string().optional(),
    constraint_name: z.string().optional(),
    message: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

export const readOnlyTransactionOptions = {
  isolationLevel: "repeatable read",
  accessMode: "read only",
} as const;

const connectionErrorCodes = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "CONNECTION_ENDED",
  "57P01",
  "57P02",
  "57P03",
]);

function isPendingDeleteConflict(cause: unknown, depth = 0): boolean {
  if (depth > 4 || !cause) return false;

  const parsed = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!parsed.success) return false;

  if (
    parsed.data.code === "23505" &&
    parsed.data.constraint_name === "arsip_operasi_one_pending_delete_per_archive_unique"
  ) {
    return true;
  }

  return isPendingDeleteConflict(parsed.data.cause, depth + 1);
}

function isDatabaseUnavailable(cause: unknown, depth = 0): boolean {
  if (depth > 4 || !cause) return false;

  const parsed = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!parsed.success) return false;

  const { code, message, cause: nested } = parsed.data;

  if (code && (connectionErrorCodes.has(code) || code.startsWith("08"))) {
    return true;
  }

  if (message && message.includes("DATABASE_URL")) {
    return true;
  }

  return isDatabaseUnavailable(nested, depth + 1);
}

export function mapArchiveDatabaseError(cause: unknown): ArchiveRepositoryError {
  if (cause instanceof ArchiveRepositoryError) return cause;

  if (isPendingDeleteConflict(cause)) {
    return new ArchiveRepositoryError("CONFLICT", { cause });
  }

  if (isDatabaseUnavailable(cause)) {
    return new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE", { cause });
  }

  return new ArchiveRepositoryError("INTERNAL_ERROR", { cause });
}
