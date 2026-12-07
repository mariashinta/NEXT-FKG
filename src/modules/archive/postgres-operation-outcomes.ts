import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { arsipOperasi } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { archiveRetryDelayMs, requireLockedOperationRow } from "./postgres-operation-journal";
import { ArchiveRepositoryError } from "./repository";
import type { ArchiveMutation, UUID } from "./types";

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
        nextAttemptAt: null,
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
