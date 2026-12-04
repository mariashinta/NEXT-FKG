import "server-only";
import { z } from "zod";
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

function repositoryError(cause: unknown): ClassesRepositoryError {
  if (cause instanceof ClassesRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new ClassesRepositoryError("CONFLICT");

  return new ClassesRepositoryError("INTERNAL_ERROR");
}

export async function asAdministrator<T>(
  actorId: UUID,
  operation: (transaction: DatabaseTransaction) => Promise<T>,
): Promise<T> {
  try {
    return await withIdentityRlsContext(actorId, operation);
  } catch (cause) {
    throw repositoryError(cause);
  }
}
