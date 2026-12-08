import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { arsipDokumen, arsipOperasi, arsipRingkasanKelas } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  type ArchiveJournalTransaction,
  type PendingOperationRow,
  archiveRetryDelayMs,
  requireLockedOperationRow,
} from "./postgres-operation-journal";
import { acquireArchiveTargetXactLock } from "./postgres-operation-lock";
import { ArchiveRepositoryError } from "./repository";
import type { ArchiveEntry, ArchiveMutation, UUID } from "./types";

function resolveUploadValues(
  current: PendingOperationRow,
  fallback?: { fileName: string; fileType: ArchiveEntry["fileType"]; sizeBytes: number },
) {
  if (current.filename && current.contentType && current.sizeBytes !== null) {
    return {
      fileName: current.filename,
      sizeBytes: current.sizeBytes,
      fileType: current.contentType,
    };
  }

  if (!fallback) {
    throw new ArchiveRepositoryError("INTERNAL_ERROR");
  }

  return fallback;
}

async function syncClassSummaryAndOperationSuccess(
  transaction: ArchiveJournalTransaction,
  operationId: UUID,
  kelasId: UUID,
): Promise<void> {
  await transaction
    .insert(arsipRingkasanKelas)
    .values({
      kelasId,
      lastChangedAt: sql`now()`,
    })
    .onConflictDoUpdate({
      target: arsipRingkasanKelas.kelasId,
      set: {
        lastChangedAt: sql`greatest(${arsipRingkasanKelas.lastChangedAt}, excluded.last_changed_at)`,
      },
    });

  await transaction
    .update(arsipOperasi)
    .set({
      state: "succeeded",
      lastErrorCode: null,
      nextAttemptAt: null,
      updatedAt: sql`now()`,
    })
    .where(and(eq(arsipOperasi.id, operationId), eq(arsipOperasi.state, "pending")));
}

export async function publishArchiveUploadInTransaction(
  transaction: ArchiveJournalTransaction,
  operationId: UUID,
  fallback?: { fileName: string; fileType: ArchiveEntry["fileType"]; sizeBytes: number },
  allowAlreadySucceeded = false,
): Promise<ArchiveMutation> {
  const current = await requireLockedOperationRow(transaction, operationId);

  if (current.state === "succeeded" && allowAlreadySucceeded) {
    return { status: "completed", archiveId: current.archiveId };
  }

  if (current.state !== "pending") {
    throw new ArchiveRepositoryError("INVALID_TRANSITION");
  }

  const values = resolveUploadValues(current, fallback);

  const [published] = await transaction
    .insert(arsipDokumen)
    .values({
      id: current.archiveId,
      kelasId: current.kelasId,
      jenisDokumen: current.jenisDokumen,
      objectKey: current.objectKey,
      fileName: values.fileName,
      fileSize: values.sizeBytes,
      fileType: values.fileType,
      uploadedBy: current.actorId,
    })
    .returning({ id: arsipDokumen.id });

  if (!published) throw new ArchiveRepositoryError("INTERNAL_ERROR");

  await syncClassSummaryAndOperationSuccess(transaction, current.id, current.kelasId);

  return { status: "completed", archiveId: current.archiveId };
}

export async function commitArchiveDeleteInTransaction(
  transaction: ArchiveJournalTransaction,
  operationId: UUID,
  allowAlreadySucceeded = false,
): Promise<ArchiveMutation> {
  const [targetRow] = await transaction
    .select({ archiveId: arsipOperasi.archiveId })
    .from(arsipOperasi)
    .where(eq(arsipOperasi.id, operationId));

  if (!targetRow) {
    throw new ArchiveRepositoryError("INTERNAL_ERROR");
  }

  await acquireArchiveTargetXactLock(transaction, targetRow.archiveId);

  const current = await requireLockedOperationRow(transaction, operationId);

  if (current.state === "succeeded" && allowAlreadySucceeded) {
    return { status: "completed", archiveId: current.archiveId };
  }

  if (current.state !== "pending") {
    throw new ArchiveRepositoryError("INVALID_TRANSITION");
  }

  await transaction
    .delete(arsipDokumen)
    .where(and(eq(arsipDokumen.id, current.archiveId), eq(arsipDokumen.kelasId, current.kelasId)));

  await syncClassSummaryAndOperationSuccess(transaction, current.id, current.kelasId);

  return { status: "completed", archiveId: current.archiveId };
}

export async function recordPendingOperationState(
  actorId: UUID,
  operationId: UUID,
  errorCode: string,
  failureMessage: string,
): Promise<ArchiveMutation> {
  return withIdentityRlsContext(actorId, async (transaction) => {
    const current = await requireLockedOperationRow(transaction, operationId);

    if (current.state === "succeeded") {
      return { status: "completed", archiveId: current.archiveId };
    }

    if (current.state === "failed") {
      return {
        status: "failed",
        code: current.lastErrorCode ?? "STORAGE_UNAVAILABLE",
        message: failureMessage,
      };
    }

    await transaction
      .update(arsipOperasi)
      .set({
        lastErrorCode: errorCode,
        nextAttemptAt: new Date(Date.now() + archiveRetryDelayMs),
        updatedAt: sql`now()`,
      })
      .where(and(eq(arsipOperasi.id, current.id), eq(arsipOperasi.state, "pending")));

    return { status: "pending", requestId: current.id };
  });
}

export async function recordFailedOperationState(
  actorId: UUID,
  operationId: UUID,
  failureMessage: string,
  scheduleOrphanCleanup = false,
): Promise<ArchiveMutation> {
  return withIdentityRlsContext(actorId, async (transaction) => {
    const current = await requireLockedOperationRow(transaction, operationId);

    if (current.state === "failed") {
      return {
        status: "failed",
        code: current.lastErrorCode ?? "STORAGE_UNAVAILABLE",
        message: failureMessage,
      };
    }

    if (current.state !== "pending") {
      throw new ArchiveRepositoryError("INVALID_TRANSITION");
    }

    await transaction
      .update(arsipOperasi)
      .set({
        state: "failed",
        lastErrorCode: "STORAGE_UNAVAILABLE",
        nextAttemptAt: scheduleOrphanCleanup ? sql`now()` : null,
        updatedAt: sql`now()`,
      })
      .where(and(eq(arsipOperasi.id, current.id), eq(arsipOperasi.state, "pending")));

    return {
      status: "failed",
      code: "STORAGE_UNAVAILABLE",
      message: failureMessage,
    };
  });
}
