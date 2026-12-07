import "server-only";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { readEnvironment } from "@/server/config";
import type { ArchiveJournalTransaction } from "./postgres-operation-journal";
import { ArchiveRepositoryError } from "./repository";
import type { ArchiveReconciliationLockResult, UUID } from "./types";

function deriveAdvisoryLockKeys(requestId: UUID): [number, number] {
  const compact = requestId.replaceAll("-", "");
  const lockKey1 = Number.parseInt(compact.slice(0, 8), 16) | 0;
  const lockKey2 = Number.parseInt(compact.slice(8, 16), 16) | 0;

  return [lockKey1, lockKey2];
}

function deriveArchiveTargetLockKey(archiveId: UUID): string {
  const compact = archiveId.replaceAll("-", "").slice(0, 16);
  const unsigned = BigInt(`0x${compact}`);

  return BigInt.asIntN(64, unsigned).toString();
}

export async function acquireArchiveTargetXactLock(
  transaction: ArchiveJournalTransaction,
  archiveId: UUID,
): Promise<void> {
  const lockKey = deriveArchiveTargetLockKey(archiveId);

  await transaction.execute(sql`SELECT pg_advisory_xact_lock(${lockKey}::int8)`);
}

export async function withArchiveOperationLock<T>(
  requestId: UUID,
  work: () => Promise<T>,
  connectionString?: string,
): Promise<T> {
  const targetUrl = connectionString ?? readEnvironment().DATABASE_URL;

  if (!targetUrl) {
    throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
  }

  const [lockKey1, lockKey2] = deriveAdvisoryLockKeys(requestId);
  const lockClient = postgres(targetUrl, { max: 1 });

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

export async function tryWithArchiveOperationLock<T>(
  requestId: UUID,
  connectionString: string,
  work: () => Promise<T>,
): Promise<ArchiveReconciliationLockResult<T>> {
  if (!connectionString) {
    throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
  }

  const [lockKey1, lockKey2] = deriveAdvisoryLockKeys(requestId);
  const lockClient = postgres(connectionString, { max: 1 });

  try {
    const [lockRow] = await lockClient<{ acquired: boolean }[]>`
      SELECT pg_try_advisory_lock(${lockKey1}::int4, ${lockKey2}::int4) AS acquired
    `;

    if (!lockRow?.acquired) {
      return { acquired: false };
    }

    try {
      return { acquired: true, value: await work() };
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
