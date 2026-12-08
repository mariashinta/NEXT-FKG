import { ArchiveObjectStoreError, ArchiveRepositoryError } from "./repository";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "./upload-validation";
import type {
  ArchiveEntry,
  ArchiveKind,
  ArchiveMutation,
  ArchiveObjectStore,
  PreparedArchiveUpload,
  UUID,
} from "./types";

export type MemoryArchiveEntryRecord = ArchiveEntry & { objectKey: string };

export type MemoryArchiveOperationRecord = {
  id: UUID;
  kelasId: UUID;
  actorId: UUID | null;
  operation: "upload" | "delete";
  archiveId: UUID;
  jenisDokumen: ArchiveKind;
  objectKey: string;
  filename: string | null;
  contentType: ArchiveEntry["fileType"] | null;
  sizeBytes: number | null;
  contentSha256: string | null;
  state: "pending" | "succeeded" | "failed";
  lastErrorCode: string | null;
  nextAttemptAt: string | null;
  createdAt?: string;
  updatedAt?: string;
};

type MemoryUploadContext = {
  classIds: Set<UUID>;
  entries: MemoryArchiveEntryRecord[];
  operations: Map<UUID, MemoryArchiveOperationRecord>;
  objectStore: ArchiveObjectStore;
  nextTimestamp: () => string;
  recordClassChange: (classId: UUID, timestamp: string) => void;
};

function matchesUploadOperation(
  operation: MemoryArchiveOperationRecord,
  actorId: UUID,
  input: PreparedArchiveUpload,
): boolean {
  return (
    operation.operation === "upload" &&
    operation.kelasId === input.classId &&
    operation.actorId === actorId &&
    operation.jenisDokumen === input.kind &&
    operation.contentSha256 === input.contentSha256 &&
    operation.sizeBytes === input.sizeBytes &&
    operation.contentType === input.fileType
  );
}

function findOrCreatePendingUpload(
  context: MemoryUploadContext,
  actorId: UUID,
  input: PreparedArchiveUpload,
):
  | { done: true; mutation: ArchiveMutation }
  | { done: false; isRetry: boolean; operation: MemoryArchiveOperationRecord } {
  const existing = context.operations.get(input.requestId);

  if (existing) {
    if (!matchesUploadOperation(existing, actorId, input)) {
      throw new ArchiveRepositoryError("REQUEST_ID_CONFLICT");
    }

    if (existing.state === "succeeded") {
      return { done: true, mutation: { status: "completed", archiveId: existing.archiveId } };
    }

    if (existing.state === "failed") {
      return {
        done: true,
        mutation: {
          status: "failed",
          code: existing.lastErrorCode ?? "STORAGE_UNAVAILABLE",
          message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
        },
      };
    }

    return { done: false, isRetry: true, operation: existing };
  }

  if (!context.classIds.has(input.classId)) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  const timestamp = context.nextTimestamp();

  const operation: MemoryArchiveOperationRecord = {
    id: input.requestId,
    kelasId: input.classId,
    actorId,
    operation: "upload",
    archiveId: globalThis.crypto.randomUUID(),
    jenisDokumen: input.kind,
    objectKey: input.objectKey,
    filename: input.fileName,
    contentType: input.fileType,
    sizeBytes: input.sizeBytes,
    contentSha256: input.contentSha256,
    state: "pending",
    lastErrorCode: null,
    nextAttemptAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  context.operations.set(input.requestId, operation);

  return { done: false, isRetry: false, operation };
}

function publishUploadSuccess(
  context: MemoryUploadContext,
  operation: MemoryArchiveOperationRecord,
  input: PreparedArchiveUpload,
): ArchiveMutation {
  const publishedAt = context.nextTimestamp();

  context.entries.push({
    id: operation.archiveId,
    classId: operation.kelasId,
    kind: operation.jenisDokumen,
    fileName: operation.filename ?? input.fileName,
    fileSize: operation.sizeBytes ?? input.sizeBytes,
    fileType: operation.contentType ?? input.fileType,
    uploadedBy: operation.actorId,
    createdAt: publishedAt,
    objectKey: operation.objectKey,
  });
  operation.state = "succeeded";
  operation.lastErrorCode = null;
  operation.nextAttemptAt = null;
  operation.updatedAt = publishedAt;
  context.recordClassChange(operation.kelasId, publishedAt);

  return { status: "completed", archiveId: operation.archiveId };
}

function keepUploadPending(
  operation: MemoryArchiveOperationRecord,
  errorCode: string,
): ArchiveMutation {
  const now = Date.now();
  operation.state = "pending";
  operation.lastErrorCode = errorCode;
  operation.nextAttemptAt = new Date(now + 30_000).toISOString();
  operation.updatedAt = new Date(now).toISOString();

  return { status: "pending", requestId: operation.id };
}

function markUploadFailed(operation: MemoryArchiveOperationRecord): ArchiveMutation {
  const nowIso = new Date().toISOString();
  operation.state = "failed";
  operation.lastErrorCode = "STORAGE_UNAVAILABLE";
  operation.nextAttemptAt = nowIso;
  operation.updatedAt = nowIso;

  return {
    status: "failed",
    code: "STORAGE_UNAVAILABLE",
    message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  };
}

async function verifyPendingObject(
  context: MemoryUploadContext,
  operation: MemoryArchiveOperationRecord,
  input: PreparedArchiveUpload,
): Promise<ArchiveMutation | null> {
  try {
    const metadata = await context.objectStore.head(operation.objectKey);

    if (
      metadata &&
      metadata.sizeBytes === operation.sizeBytes &&
      metadata.contentSha256 === operation.contentSha256
    ) {
      return publishUploadSuccess(context, operation, input);
    }

    return null;
  } catch (error) {
    const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

    return keepUploadPending(operation, code);
  }
}

export async function runMemoryArchiveUpload(
  context: MemoryUploadContext,
  actorId: UUID,
  input: PreparedArchiveUpload,
): Promise<ArchiveMutation> {
  const step = findOrCreatePendingUpload(context, actorId, input);

  if (step.done) return step.mutation;

  const { isRetry, operation } = step;

  if (isRetry) {
    const verified = await verifyPendingObject(context, operation, input);

    if (verified) return verified;
  }

  try {
    await context.objectStore.put(operation.objectKey, input.file, input.contentSha256);

    return publishUploadSuccess(context, operation, input);
  } catch (error) {
    if (
      error instanceof ArchiveObjectStoreError &&
      (error.code === "TIMEOUT" || error.code === "AMBIGUOUS")
    ) {
      return keepUploadPending(operation, error.code);
    }

    return markUploadFailed(operation);
  }
}
