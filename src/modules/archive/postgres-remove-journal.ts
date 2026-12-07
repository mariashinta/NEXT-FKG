import "server-only";
import { and, eq } from "drizzle-orm";
import { arsipDokumen, arsipOperasi } from "@/server/db/archive-schema";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas } from "@/server/db/schema";
import {
  archiveRetryDelayMs,
  findLockedOperationRow,
  type PendingOperationRow,
} from "./postgres-operation-journal";
import { acquireArchiveTargetXactLock } from "./postgres-operation-lock";
import { ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE, ArchiveRepositoryError } from "./repository";
import type { ArchiveMutation, DeleteArchiveInput, UUID } from "./types";

export type ActiveDeleteOperation = {
  id: UUID;
  archiveId: UUID;
  objectKey: string;
};

export type PreparedDeleteStep =
  | { kind: "return"; mutation: ArchiveMutation }
  | { kind: "execute"; isRetry: boolean; operation: ActiveDeleteOperation };

function matchesDeleteOperation(
  existing: PendingOperationRow,
  actorId: UUID,
  input: DeleteArchiveInput,
): boolean {
  return (
    existing.operation === "delete" &&
    existing.kelasId.toLowerCase() === input.classId &&
    existing.actorId?.toLowerCase() === actorId.toLowerCase() &&
    existing.archiveId.toLowerCase() === input.archiveId
  );
}

function mapExistingDeleteStep(existing: PendingOperationRow): PreparedDeleteStep {
  if (existing.state === "succeeded") {
    return { kind: "return", mutation: { status: "completed", archiveId: existing.archiveId } };
  }

  if (existing.state === "failed") {
    return {
      kind: "return",
      mutation: {
        status: "failed",
        code: existing.lastErrorCode ?? "STORAGE_UNAVAILABLE",
        message: ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
      },
    };
  }

  return {
    kind: "execute",
    isRetry: true,
    operation: {
      id: existing.id,
      archiveId: existing.archiveId,
      objectKey: existing.objectKey,
    },
  };
}

export async function prepareDeleteOperation(
  actorId: UUID,
  input: DeleteArchiveInput,
): Promise<PreparedDeleteStep> {
  return withIdentityRlsContext(actorId, async (transaction) => {
    const existing = await findLockedOperationRow(transaction, input.requestId);

    if (existing) {
      if (!matchesDeleteOperation(existing, actorId, input)) {
        throw new ArchiveRepositoryError("REQUEST_ID_CONFLICT");
      }

      return mapExistingDeleteStep(existing);
    }

    await acquireArchiveTargetXactLock(transaction, input.archiveId);

    const [classRow] = await transaction
      .select({ id: kelas.id })
      .from(kelas)
      .where(eq(kelas.id, input.classId));

    if (!classRow) {
      throw new ArchiveRepositoryError("NOT_FOUND");
    }

    const [entry] = await transaction
      .select({
        id: arsipDokumen.id,
        kelasId: arsipDokumen.kelasId,
        jenisDokumen: arsipDokumen.jenisDokumen,
        objectKey: arsipDokumen.objectKey,
      })
      .from(arsipDokumen)
      .where(and(eq(arsipDokumen.id, input.archiveId), eq(arsipDokumen.kelasId, input.classId)));

    if (!entry) {
      throw new ArchiveRepositoryError("NOT_FOUND");
    }

    const [activeDelete] = await transaction
      .select({ id: arsipOperasi.id })
      .from(arsipOperasi)
      .where(
        and(
          eq(arsipOperasi.archiveId, entry.id),
          eq(arsipOperasi.operation, "delete"),
          eq(arsipOperasi.state, "pending"),
        ),
      );

    if (activeDelete) {
      throw new ArchiveRepositoryError("CONFLICT");
    }

    const nextAttemptAt = new Date(Date.now() + archiveRetryDelayMs);

    await transaction.insert(arsipOperasi).values({
      id: input.requestId,
      kelasId: entry.kelasId,
      actorId,
      operation: "delete",
      archiveId: entry.id,
      jenisDokumen: entry.jenisDokumen,
      objectKey: entry.objectKey,
      filename: null,
      contentType: null,
      sizeBytes: null,
      contentSha256: null,
      state: "pending",
      lastErrorCode: null,
      nextAttemptAt,
    });

    return {
      kind: "execute",
      isRetry: false,
      operation: {
        id: input.requestId,
        archiveId: entry.id,
        objectKey: entry.objectKey,
      },
    };
  });
}
