import "server-only";
import { z } from "zod";
import { isDatabaseUnavailable, readOnlyTransactionOptions } from "@/server/db/database-errors";
import { ArchiveRepositoryError } from "./repository";

export { readOnlyTransactionOptions };

const databaseErrorEnvelopeSchema = z
  .object({
    code: z.string().optional(),
    constraint_name: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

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
