import { ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE, ArchiveRepositoryError } from "./repository";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "./upload-validation";
import type { ArchiveMutation, UUID } from "./types";

export type ArchiveOperationOutcomeRow = {
  id: UUID;
  operation: "upload" | "delete";
  archiveId: UUID;
  state: "pending" | "succeeded" | "failed";
  lastErrorCode: string | null;
};

export function recoveryMessageForOperation(operation: "upload" | "delete"): string {
  return operation === "delete"
    ? ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE
    : ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE;
}

export function mapJournalStateToMutation(row: ArchiveOperationOutcomeRow): ArchiveMutation {
  if (row.state === "succeeded") {
    return { status: "completed", archiveId: row.archiveId };
  }

  if (row.state === "failed") {
    return {
      status: "failed",
      code: row.lastErrorCode ?? "STORAGE_UNAVAILABLE",
      message: recoveryMessageForOperation(row.operation),
    };
  }

  if (row.state === "pending") {
    return { status: "pending", requestId: row.id };
  }

  throw new ArchiveRepositoryError("INTERNAL_ERROR");
}
