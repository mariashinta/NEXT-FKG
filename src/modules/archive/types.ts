import type { z } from "zod";
import type { Administrator } from "@/modules/identity";
import type { ClassContext } from "@/modules/classes";
import type { Download, Result } from "@/modules/shared";
import type { UUID } from "@/modules/master-data";
import type { archiveRemoveInputSchema } from "./schemas";

export type { UUID } from "@/modules/master-data";

export type ArchiveKind = "dhk" | "dhun";

export type ArchiveScope = { semesterId?: UUID; programId?: UUID };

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
  getOperation(classId: UUID, requestId: UUID): ArchiveMutation;
  listHistory(actorId: UUID, classId: UUID): Promise<ArchiveEntry[]>;
  openPreview(actorId: UUID, classId: UUID, archiveId: UUID): Promise<PrivateFile>;
  listArchiveSummary(scope: ArchiveScope): ArchiveSummaryRow[];
  getCompleteness(scope: ArchiveScope): ArchiveCompleteness;
  exportArchiveSummary(scope: ArchiveScope): Download;
};

export type ArchiveHistoryRepository = Pick<ArchiveRepository, "listHistory" | "openPreview">;

export type ArchiveUploadRepository = Pick<ArchiveRepository, "upload">;

export type ArchiveRemoveRepository = Pick<ArchiveRepository, "remove">;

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
  openPreview(actor: Administrator, classId: UUID, archiveId: UUID): Promise<Result<PrivateFile>>;
  listArchiveSummary(
    actor: Administrator,
    scope: ArchiveScope,
  ): Promise<Result<ArchiveSummaryRow[]>>;
  getCompleteness(actor: Administrator, scope: ArchiveScope): Promise<Result<ArchiveCompleteness>>;
  exportArchiveSummary(actor: Administrator, scope: ArchiveScope): Promise<Result<Download>>;
};

export type ArchiveHistoryService = Pick<ArchiveService, "listHistory" | "openPreview">;

export type ArchiveUploadService = Pick<ArchiveService, "upload">;

export type ArchiveRemoveService = Pick<ArchiveService, "remove">;
