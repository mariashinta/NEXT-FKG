import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { arsipDokumen, arsipOperasi, arsipRingkasanKelas } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { requireLockedOperationRow } from "./postgres-operation-journal";
import { acquireArchiveTargetXactLock } from "./postgres-operation-lock";
import {
  recordFailedOperationState,
  recordPendingOperationState,
} from "./postgres-operation-outcomes";
import { ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE, ArchiveRepositoryError } from "./repository";
import type { ArchiveMutation, UUID } from "./types";

export async function commitDeletedArchive(
  actorId: UUID,
  operationId: UUID,
): Promise<ArchiveMutation> {
  return withIdentityRlsContext(actorId, async (transaction) => {
    const [targetRow] = await transaction
      .select({ archiveId: arsipOperasi.archiveId })
      .from(arsipOperasi)
      .where(eq(arsipOperasi.id, operationId));

    if (!targetRow) {
      throw new ArchiveRepositoryError("INTERNAL_ERROR");
    }

    await acquireArchiveTargetXactLock(transaction, targetRow.archiveId);

    const current = await requireLockedOperationRow(transaction, operationId);

    if (current.state === "succeeded") {
      return { status: "completed", archiveId: current.archiveId };
    }

    if (current.state !== "pending") {
      throw new ArchiveRepositoryError("INVALID_TRANSITION");
    }

    await transaction
      .delete(arsipDokumen)
      .where(
        and(eq(arsipDokumen.id, current.archiveId), eq(arsipDokumen.kelasId, current.kelasId)),
      );

    await transaction
      .insert(arsipRingkasanKelas)
      .values({
        kelasId: current.kelasId,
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
      .where(and(eq(arsipOperasi.id, current.id), eq(arsipOperasi.state, "pending")));

    return { status: "completed", archiveId: current.archiveId };
  });
}

export async function recordPendingDeleteState(
  actorId: UUID,
  operationId: UUID,
  errorCode: string,
): Promise<ArchiveMutation> {
  return recordPendingOperationState(
    actorId,
    operationId,
    errorCode,
    ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
  );
}

export async function recordFailedDeleteState(
  actorId: UUID,
  operationId: UUID,
): Promise<ArchiveMutation> {
  return recordFailedOperationState(
    actorId,
    operationId,
    ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
  );
}
