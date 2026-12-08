import "server-only";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  commitArchiveDeleteInTransaction,
  recordFailedOperationState,
  recordPendingOperationState,
} from "./postgres-operation-outcomes";
import { ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE } from "./repository";
import type { ArchiveMutation, UUID } from "./types";

export async function commitDeletedArchive(
  actorId: UUID,
  operationId: UUID,
): Promise<ArchiveMutation> {
  return withIdentityRlsContext(actorId, (transaction) =>
    commitArchiveDeleteInTransaction(transaction, operationId, true),
  );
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
    false,
  );
}
