import "server-only";
import { eq } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { arsipOperasi } from "@/server/db/archive-schema";
import { ArchiveRepositoryError } from "./repository";
import type { ArchiveKind, UUID } from "./types";

export type ArchiveJournalTransaction = Pick<
  DatabaseTransaction,
  "select" | "insert" | "update" | "delete" | "execute"
>;

export const archiveRetryDelayMs = 30_000;

export type PendingOperationRow = {
  id: UUID;
  kelasId: UUID;
  actorId: UUID | null;
  operation: "upload" | "delete";
  archiveId: UUID;
  jenisDokumen: ArchiveKind;
  objectKey: string;
  filename: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  contentSha256: string | null;
  state: "pending" | "succeeded" | "failed";
  lastErrorCode: string | null;
};

const operationColumns = {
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
};

export async function findLockedOperationRow(
  transaction: ArchiveJournalTransaction,
  operationId: UUID,
): Promise<PendingOperationRow | null> {
  const [row] = await transaction
    .select(operationColumns)
    .from(arsipOperasi)
    .where(eq(arsipOperasi.id, operationId))
    .for("update");

  return row ?? null;
}

export async function requireLockedOperationRow(
  transaction: ArchiveJournalTransaction,
  operationId: UUID,
): Promise<PendingOperationRow> {
  const row = await findLockedOperationRow(transaction, operationId);

  if (!row) throw new ArchiveRepositoryError("INTERNAL_ERROR");

  return row;
}
