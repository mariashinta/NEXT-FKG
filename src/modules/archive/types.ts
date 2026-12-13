import type { z } from "zod";
import type { Administrator } from "@/modules/identity";
import type { ClassContext } from "@/modules/classes";
import type { Download, Result } from "@/modules/shared";
import type { UUID } from "@/modules/master-data";
import type { archiveRemoveInputSchema } from "./schemas";

export type { UUID } from "@/modules/master-data";

export type ArchiveKind = "dhk" | "dhun";

export type ArchiveScope = { semesterId?: UUID; programId?: UUID };

export type ArchiveStatusFilter =
  | "complete"
  | "incomplete"
  | "uploaded"
  | "dhk-uploaded"
  | "dhk-pending"
  | "dhun-uploaded"
  | "dhun-pending";

export type ArchiveViewFilters = { search?: string; status?: ArchiveStatusFilter };

export type ArchiveSummaryFilters = ArchiveScope & ArchiveViewFilters;

export type ArchiveEntry = {
  id: UUID;
  classId: UUID;
  kind: ArchiveKind;
  fileName: string;
  fileSize: number;
  fileType: "application/pdf" | "image/jpeg" | "image/png";
  uploadedBy: UUID | null;
  createdAt: string;
};

export type ArchiveMutation =
  | { status: "completed"; archiveId: UUID }
  | { status: "pending"; requestId: UUID }
  | { status: "failed"; code: string; message: string };

export type ArchiveStatus = "menunggu" | "sudah_unggah";

export type ArchiveClassStatus = {
  dhk: ArchiveStatus;
  dhun: ArchiveStatus;
};

export type ArchiveSummaryRow = {
  classId: UUID;
  className: string;
  semester: ClassContext["semester"];
  program: ClassContext["program"];
  course: ClassContext["course"];
  dhk: ArchiveStatus;
  dhun: ArchiveStatus;
  completedKinds: 0 | 1 | 2;
  lastChangedAt: string | null;
};

export type ArchiveCompleteness = {
  classCount: number;
  dhkUploaded: number;
  dhunUploaded: number;
  completeClassCount: number;
};

export type ArchiveWorkspaceSummary = {
  rows: ArchiveSummaryRow[];
  completeness: ArchiveCompleteness;
};

export type PrivateFile = {
  stream: ReadableStream<Uint8Array>;
  size: number;
  contentType: ArchiveEntry["fileType"];
  fileName: string;
};

export type ObjectMetadata = {
  sizeBytes: number;
  contentSha256: string | null;
  contentType: string | null;
};

export type ArchiveObjectStore = {
  put(key: string, file: File, contentSha256: string): Promise<void>;
  head(key: string): Promise<ObjectMetadata | null>;
  open(key: string): Promise<ReadableStream<Uint8Array>>;
  delete(key: string): Promise<void>;
  checkBucket(): Promise<void>;
};

export type PreparedArchiveUpload = {
  classId: UUID;
  kind: ArchiveKind;
  requestId: UUID;
  objectKey: string;
  fileName: string;
  fileType: ArchiveEntry["fileType"];
  sizeBytes: number;
  contentSha256: string;
  file: File;
};

export type DeleteArchiveInput = z.infer<typeof archiveRemoveInputSchema>;

export type ArchiveRepository = {
  upload(actorId: UUID, input: PreparedArchiveUpload): Promise<ArchiveMutation>;
  remove(actorId: UUID, input: DeleteArchiveInput): Promise<ArchiveMutation>;
  getOperation(actorId: UUID, classId: UUID, requestId: UUID): Promise<ArchiveMutation>;
  listHistory(actorId: UUID, classId: UUID): Promise<ArchiveEntry[]>;
  getLastChangedAt(actorId: UUID, classId: UUID): Promise<string | null>;
  openPreview(actorId: UUID, classId: UUID, archiveId: UUID): Promise<PrivateFile>;
  listArchiveSummary(actorId: UUID, scope: ArchiveScope): Promise<ArchiveSummaryRow[]>;
  getCompleteness(actorId: UUID, scope: ArchiveScope): Promise<ArchiveCompleteness>;
  getWorkspaceSummary(actorId: UUID, scope: ArchiveScope): Promise<ArchiveWorkspaceSummary>;
  getClassStatus(actorId: UUID, classId: UUID): Promise<ArchiveClassStatus>;
};

export type ArchiveHistoryRepository = Pick<
  ArchiveRepository,
  "listHistory" | "getLastChangedAt" | "openPreview"
>;

export type ArchiveUploadRepository = Pick<ArchiveRepository, "upload">;

export type ArchiveRemoveRepository = Pick<ArchiveRepository, "remove">;

export type ArchiveOperationRepository = Pick<ArchiveRepository, "getOperation">;

export type ArchiveSummaryRepository = Pick<
  ArchiveRepository,
  "listArchiveSummary" | "getCompleteness" | "getWorkspaceSummary"
>;

export type ArchiveService = {
  upload(
    actor: Administrator,
    input: { classId: UUID; kind: ArchiveKind; requestId: UUID; file: File },
  ): Promise<Result<ArchiveMutation>>;
  remove(actor: Administrator, input: DeleteArchiveInput): Promise<Result<ArchiveMutation>>;
  getOperation(
    actor: Administrator,
    classId: UUID,
    requestId: UUID,
  ): Promise<Result<ArchiveMutation>>;
  listHistory(actor: Administrator, classId: UUID): Promise<Result<ArchiveEntry[]>>;
  getLastChangedAt(actor: Administrator, classId: UUID): Promise<Result<string | null>>;
  openPreview(actor: Administrator, classId: UUID, archiveId: UUID): Promise<Result<PrivateFile>>;
  listArchiveSummary(
    actor: Administrator,
    scope: ArchiveScope,
  ): Promise<Result<ArchiveSummaryRow[]>>;
  getCompleteness(actor: Administrator, scope: ArchiveScope): Promise<Result<ArchiveCompleteness>>;
  getWorkspaceSummary(
    actor: Administrator,
    scope: ArchiveScope,
  ): Promise<Result<ArchiveWorkspaceSummary>>;
  getClassStatus(actor: Administrator, classId: UUID): Promise<Result<ArchiveClassStatus>>;
  exportArchiveSummary(
    actor: Administrator,
    scope: ArchiveScope,
    view?: ArchiveViewFilters,
  ): Promise<Result<Download>>;
};

export type ArchiveHistoryService = Pick<
  ArchiveService,
  "listHistory" | "getLastChangedAt" | "openPreview"
>;

export type ArchiveUploadService = Pick<ArchiveService, "upload">;

export type ArchiveRemoveService = Pick<ArchiveService, "remove">;

export type ArchiveOperationService = Pick<ArchiveService, "getOperation">;

export type ArchiveSummaryService = Pick<
  ArchiveService,
  "listArchiveSummary" | "getCompleteness" | "getWorkspaceSummary" | "exportArchiveSummary"
>;

export type ArchiveClassStatusRepository = Pick<ArchiveRepository, "getClassStatus">;

export type ArchiveClassStatusService = Pick<ArchiveService, "getClassStatus">;

export type ArchiveReconciliationPolicy = {
  baseRetryDelayMs: number;
  maxRetryDelayMs: number;
  maxPendingDurationMs: number;
  latePutGraceMs: number;
  batchSize: number;
};

export type ArchiveReconciliationSummary = {
  pendingProcessed: number;
  succeeded: number;
  rescheduled: number;
  failed: number;
  orphansCleaned: number;
  orphansDeferred: number;
  skippedLocked: number;
};

export type ReconcilableOperation = {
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
  nextAttemptAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ArchiveReconciliationLockResult<T> = { acquired: true; value: T } | { acquired: false };

export type ArchiveReconciliationStore = {
  listDuePendingOperationIds(now: Date, limit: number): Promise<UUID[]>;
  listDueOrphanCleanupIds(now: Date, limit: number): Promise<UUID[]>;
  tryWithOperationLock<T>(
    requestId: UUID,
    work: () => Promise<T>,
  ): Promise<ArchiveReconciliationLockResult<T>>;
  loadOperation(requestId: UUID): Promise<ReconcilableOperation | null>;
  commitUploadSuccess(requestId: UUID, now: Date): Promise<void>;
  commitDeleteSuccess(requestId: UUID, now: Date): Promise<void>;
  reschedulePending(
    requestId: UUID,
    errorCode: string,
    nextAttemptAt: Date,
    now: Date,
  ): Promise<void>;
  markOperationFailed(
    requestId: UUID,
    errorCode: string,
    nextAttemptAt: Date | null,
    now: Date,
  ): Promise<void>;
  hasReferencedEntry(objectKey: string): Promise<boolean>;
  scheduleOrphanRecheck(requestId: UUID, nextAttemptAt: Date | null): Promise<void>;
};
