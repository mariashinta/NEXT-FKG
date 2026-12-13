import type {
  ArchiveEntry,
  ArchiveKind,
  ArchiveMutation,
  DeleteArchiveInput,
  UUID,
} from "@/modules/archive/client";
import type { ClassContext } from "@/modules/classes";
import type { Result } from "@/modules/shared";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";

export type ArchiveKindFilter = "semua" | ArchiveKind;

export type ArchiveScreenError = {
  code: string;
  message: string;
};

export type ClassArchiveUploadInput = {
  classId: UUID;
  kind: ArchiveKind;
  requestId: UUID;
  file: File;
};

export type ClassArchivePreviewInput = {
  classId: UUID;
  archiveId: UUID;
  fileType: ArchiveEntry["fileType"];
};

export type ArchivePreviewContent = {
  url: string;
  contentType: ArchiveEntry["fileType"];
  revoke?: () => void;
};

export type PendingArchiveUpload = {
  requestId: UUID;
  kind: ArchiveKind;
  fileName: string;
  fileSize: number;
  fileType: ArchiveEntry["fileType"];
  message: string;
};

export type PendingArchiveDelete = {
  requestId: UUID;
  archiveId: UUID;
  kind: ArchiveKind;
  fileName: string;
  message: string;
};

export type ArchiveFeedback =
  | { tone: "success"; message: string }
  | { tone: "error"; message: string };

export type ClassArchiveSnapshot = {
  entries: ArchiveEntry[];
  lastChangedAt: string | null;
};

export type ClassArchiveScreenProps = {
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  initialEntries: ArchiveEntry[];
  initialError?: ArchiveScreenError | null;
  initialLastChangedAt?: string | null;
  onUpload?: (input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>;
  onLoadPreview?: (input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>;
  onRemove?: (input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>;
  onCheckOperation?: (requestId: UUID) => Promise<Result<ArchiveMutation>>;
  onRefreshHistory?: () => Promise<Result<ClassArchiveSnapshot>>;
};
