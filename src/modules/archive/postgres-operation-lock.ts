import "server-only";
import postgres from "postgres";
import { readEnvironment } from "@/server/config";
import { ArchiveRepositoryError } from "./repository";
import type { UUID } from "./types";

function deriveAdvisoryLockKeys(requestId: UUID): [number, number] {
  const compact = requestId.replaceAll("-", "");
  const lockKey1 = Number.parseInt(compact.slice(0, 8), 16) | 0;
  const lockKey2 = Number.parseInt(compact.slice(8, 16), 16) | 0;

  return [lockKey1, lockKey2];
}

export async function withArchiveOperationLock<T>(
  requestId: UUID,
  work: () => Promise<T>,
): Promise<T> {
  const { DATABASE_URL: connectionString } = readEnvironment();

  if (!connectionString) {
    throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
  }

  const [lockKey1, lockKey2] = deriveAdvisoryLockKeys(requestId);
  const lockClient = postgres(connectionString, { max: 1 });

  try {
    await lockClient`SELECT pg_advisory_lock(${lockKey1}::int4, ${lockKey2}::int4)`;

    try {
      return await work();
    } finally {
      try {
        await lockClient`SELECT pg_advisory_unlock(${lockKey1}::int4, ${lockKey2}::int4)`;
      } catch {
        // PostgreSQL releases the session advisory lock automatically when the connection closes.
      }
    }
  } finally {
    try {
      await lockClient.end({ timeout: 5 });
    } catch {
      // Preserve the primary operation outcome if connection teardown fails.
    }
  }
}
