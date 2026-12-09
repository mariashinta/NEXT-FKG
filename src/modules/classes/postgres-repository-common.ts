import "server-only";
import { z } from "zod";
import { isDatabaseUnavailable } from "@/server/db/database-errors";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { ClassesRepositoryError } from "./repository";
import type { UUID } from "./types";

const databaseErrorEnvelopeSchema = z
  .object({ code: z.string().optional(), cause: z.unknown().optional() })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

export function mapClassesDatabaseError(cause: unknown): ClassesRepositoryError {
  if (cause instanceof ClassesRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new ClassesRepositoryError("CONFLICT");

  if (isDatabaseUnavailable(cause)) return new ClassesRepositoryError("DEPENDENCY_UNAVAILABLE");

  return new ClassesRepositoryError("INTERNAL_ERROR");
}

export async function asAdministrator<T>(
  actorId: UUID,
  operation: (transaction: DatabaseTransaction) => Promise<T>,
  options?: { isolationLevel?: "repeatable read"; accessMode?: "read only" },
): Promise<T> {
  try {
    return await withIdentityRlsContext(actorId, operation, options);
  } catch (cause) {
    throw mapClassesDatabaseError(cause);
  }
}
