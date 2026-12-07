import "server-only";
import { and, asc, eq, isNotNull, isNull, lte, notExists, or } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { readArchiveReconcilerDatabaseUrl } from "@/server/config";
import * as archiveSchema from "@/server/db/archive-schema";
import { arsipDokumen, arsipOperasi } from "@/server/db/archive-schema";
import { mapArchiveDatabaseError } from "./postgres-errors";
import { requireLockedOperationRow } from "./postgres-operation-journal";
import { tryWithArchiveOperationLock } from "./postgres-operation-lock";
import {
  commitArchiveDeleteInTransaction,
  publishArchiveUploadInTransaction,
} from "./postgres-operation-outcomes";
import { ArchiveRepositoryError } from "./repository";
import { archiveEntrySchema } from "./schemas";
import type {
  ArchiveReconciliationLockResult,
  ArchiveReconciliationStore,
  ReconcilableOperation,
  UUID,
} from "./types";

type ArchiveReconcilerDatabase = PostgresJsDatabase<typeof archiveSchema>;

export class PostgresArchiveReconciliationStore implements ArchiveReconciliationStore {
  private readonly client: ReturnType<typeof postgres>;
  private readonly db: ArchiveReconcilerDatabase;

  constructor(private readonly connectionString: string) {
    if (!connectionString) {
      throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
    }

    this.client = postgres(connectionString, { max: 4, idle_timeout: 20 });
    this.db = drizzle(this.client, { schema: archiveSchema });
  }

  private async runStoreOperation<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (cause) {
      throw mapArchiveDatabaseError(cause);
    }
  }

  async close(): Promise<void> {
    await this.client.end({ timeout: 5 });
  }

  async listDuePendingOperationIds(now: Date, limit: number): Promise<UUID[]> {
    return this.runStoreOperation(async () => {
      const rows = await this.db
        .select({ id: arsipOperasi.id })
        .from(arsipOperasi)
        .where(
          and(
            eq(arsipOperasi.state, "pending"),
            or(isNull(arsipOperasi.nextAttemptAt), lte(arsipOperasi.nextAttemptAt, now)),
          ),
        )
        .orderBy(asc(arsipOperasi.nextAttemptAt), asc(arsipOperasi.createdAt))
        .limit(limit);

      return rows.map((row) => row.id);
    });
  }

  async listDueOrphanCleanupIds(now: Date, limit: number): Promise<UUID[]> {
    return this.runStoreOperation(async () => {
      const rows = await this.db
        .select({ id: arsipOperasi.id })
        .from(arsipOperasi)
        .where(
          and(
            eq(arsipOperasi.operation, "upload"),
            eq(arsipOperasi.state, "failed"),
            isNotNull(arsipOperasi.nextAttemptAt),
            lte(arsipOperasi.nextAttemptAt, now),
            notExists(
              this.db
                .select({ id: arsipDokumen.id })
                .from(arsipDokumen)
                .where(eq(arsipDokumen.objectKey, arsipOperasi.objectKey)),
            ),
          ),
        )
        .orderBy(asc(arsipOperasi.nextAttemptAt), asc(arsipOperasi.createdAt))
        .limit(limit);

      return rows.map((row) => row.id);
    });
  }

  tryWithOperationLock<T>(
    requestId: UUID,
    work: () => Promise<T>,
  ): Promise<ArchiveReconciliationLockResult<T>> {
    return this.runStoreOperation(() =>
      tryWithArchiveOperationLock(requestId, this.connectionString, work),
    );
  }

  async loadOperation(requestId: UUID): Promise<ReconcilableOperation | null> {
    return this.runStoreOperation(async () => {
      const [row] = await this.db
        .select({
          id: arsipOperasi.id,
          kelasId: arsipOperasi.kelasId,
          actorId: arsipOperasi.actorId,
          operation: arsipOperasi.operation,
          archiveId: arsipOperasi.archiveId,
          jenisDokumen: arsipOperasi.jenisDokumen,
          objectKey: arsipOperasi.objectKey,
          filename: arsipOperasi.filename,
          contentType: arsipOperasi.contentType,
          sizeBytes: arsipOperasi.sizeBytes,
          contentSha256: arsipOperasi.contentSha256,
          state: arsipOperasi.state,
          lastErrorCode: arsipOperasi.lastErrorCode,
          nextAttemptAt: arsipOperasi.nextAttemptAt,
          createdAt: arsipOperasi.createdAt,
          updatedAt: arsipOperasi.updatedAt,
        })
        .from(arsipOperasi)
        .where(eq(arsipOperasi.id, requestId));

      if (!row) return null;

      const contentType = archiveEntrySchema.shape.fileType.nullable().parse(row.contentType);

      return {
        ...row,
        contentType,
      };
    });
  }

  async commitUploadSuccess(requestId: UUID, _now: Date): Promise<void> {
    await this.runStoreOperation(() =>
      this.db.transaction(async (transaction) => {
        await publishArchiveUploadInTransaction(transaction, requestId, undefined, false);
      }),
    );
  }

  async commitDeleteSuccess(requestId: UUID, _now: Date): Promise<void> {
    await this.runStoreOperation(() =>
      this.db.transaction(async (transaction) => {
        await commitArchiveDeleteInTransaction(transaction, requestId, false);
      }),
    );
  }

  async reschedulePending(
    requestId: UUID,
    errorCode: string,
    nextAttemptAt: Date,
    now: Date,
  ): Promise<void> {
    await this.runStoreOperation(() =>
      this.db.transaction(async (transaction) => {
        const current = await requireLockedOperationRow(transaction, requestId);

        if (current.state !== "pending") {
          throw new ArchiveRepositoryError("INVALID_TRANSITION");
        }

        await transaction
          .update(arsipOperasi)
          .set({
            lastErrorCode: errorCode,
            nextAttemptAt,
            updatedAt: now,
          })
          .where(and(eq(arsipOperasi.id, current.id), eq(arsipOperasi.state, "pending")));
      }),
    );
  }

  async markOperationFailed(
    requestId: UUID,
    errorCode: string,
    nextAttemptAt: Date | null,
    now: Date,
  ): Promise<void> {
    await this.runStoreOperation(() =>
      this.db.transaction(async (transaction) => {
        const current = await requireLockedOperationRow(transaction, requestId);

        if (current.state !== "pending") {
          throw new ArchiveRepositoryError("INVALID_TRANSITION");
        }

        await transaction
          .update(arsipOperasi)
          .set({
            state: "failed",
            lastErrorCode: errorCode,
            nextAttemptAt,
            updatedAt: now,
          })
          .where(and(eq(arsipOperasi.id, current.id), eq(arsipOperasi.state, "pending")));
      }),
    );
  }

  async hasReferencedEntry(objectKey: string): Promise<boolean> {
    return this.runStoreOperation(async () => {
      const [row] = await this.db
        .select({ id: arsipDokumen.id })
        .from(arsipDokumen)
        .where(eq(arsipDokumen.objectKey, objectKey))
        .limit(1);

      return Boolean(row);
    });
  }

  async scheduleOrphanRecheck(requestId: UUID, nextAttemptAt: Date | null): Promise<void> {
    await this.runStoreOperation(() =>
      this.db.transaction(async (transaction) => {
        const current = await requireLockedOperationRow(transaction, requestId);

        if (current.state !== "failed") {
          throw new ArchiveRepositoryError("INVALID_TRANSITION");
        }

        await transaction
          .update(arsipOperasi)
          .set({ nextAttemptAt })
          .where(and(eq(arsipOperasi.id, current.id), eq(arsipOperasi.state, "failed")));
      }),
    );
  }
}

export function createPostgresArchiveReconciliationStoreFromEnvironment(): PostgresArchiveReconciliationStore {
  const connectionString = readArchiveReconcilerDatabaseUrl();

  if (!connectionString) {
    throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
  }

  return new PostgresArchiveReconciliationStore(connectionString);
}
