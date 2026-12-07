import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { arsipDokumen, arsipOperasi, arsipRingkasanKelas } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { requireLockedOperationRow } from "./postgres-operation-journal";
import {
  recordFailedOperationState,
  recordPendingOperationState,
} from "./postgres-operation-outcomes";
import { ArchiveRepositoryError } from "./repository";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "./upload-validation";
import type { ArchiveEntry, ArchiveMutation, UUID } from "./types";

export async function commitPublishedUpload(
  actorId: UUID,
  operationId: UUID,
  fallback: { fileName: string; fileType: ArchiveEntry["fileType"]; sizeBytes: number },
): Promise<ArchiveMutation> {
  return withIdentityRlsContext(actorId, async (transaction) => {
    const current = await requireLockedOperationRow(transaction, operationId);

    if (current.state === "succeeded") {
      return { status: "completed", archiveId: current.archiveId };
    }

    if (current.state !== "pending") {
      throw new ArchiveRepositoryError("INVALID_TRANSITION");
    }

    const [published] = await transaction
      .insert(arsipDokumen)
      .values({
        id: current.archiveId,
        kelasId: current.kelasId,
        jenisDokumen: current.jenisDokumen,
        objectKey: current.objectKey,
        fileName: current.filename ?? fallback.fileName,
        fileSize: current.sizeBytes ?? fallback.sizeBytes,
        fileType: current.contentType ?? fallback.fileType,
        uploadedBy: current.actorId,
      })
      .returning({ id: arsipDokumen.id });

    if (!published) throw new ArchiveRepositoryError("INTERNAL_ERROR");

    await transaction
      .insert(arsipRingkasanKelas)
      .values({
        kelasId: current.kelasId,
        lastChangedAt: sql`now()`,
      })
      .onConflictDoUpdate({
        target: arsipRingkasanKelas.kelasId,
        set: { lastChangedAt: sql`now()` },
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

export async function recordPendingUploadState(
  actorId: UUID,
  operationId: UUID,
  errorCode: string,
): Promise<ArchiveMutation> {
  return recordPendingOperationState(
    actorId,
    operationId,
    errorCode,
    ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  );
}

export async function recordFailedUploadState(
  actorId: UUID,
  operationId: UUID,
): Promise<ArchiveMutation> {
  return recordFailedOperationState(actorId, operationId, ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE);
}
