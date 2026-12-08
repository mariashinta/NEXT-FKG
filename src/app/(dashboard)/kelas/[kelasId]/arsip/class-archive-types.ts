import type { ArchiveEntry, ArchiveKind, ArchiveMutation, UUID } from "@/modules/archive";
import type { ClassContext } from "@/modules/classes";
import type { Result } from "@/modules/shared";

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

export type PendingArchiveUpload = {
  requestId: UUID;
  kind: ArchiveKind;
  fileName: string;
  fileSize: number;
  fileType: ArchiveEntry["fileType"];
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
  initialEntries: ArchiveEntry[];
  initialError?: ArchiveScreenError | null;
  initialLastChangedAt?: string | null;
  onUpload?: (input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>;
  onCheckOperation?: (requestId: UUID) => Promise<Result<ArchiveMutation>>;
  onRefreshHistory?: () => Promise<Result<ClassArchiveSnapshot>>;
};
