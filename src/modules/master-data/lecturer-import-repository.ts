import type { ImportIssue, UUID } from "./types";

export type LecturerImportCandidate = {
  row: number;
  nip: string;
  name: string;
  department: string;
};

export type LecturerImportStorageResult = { inserted: number; issues: ImportIssue[] };

export type LecturerImportPreviewResult = {
  duplicates: ImportIssue[];
  failures: ImportIssue[];
};

export type LecturerImportRepository = {
  importLecturers(
    actorId: UUID,
    rows: LecturerImportCandidate[],
  ): Promise<LecturerImportStorageResult>;
  previewLecturers(
    actorId: UUID,
    rows: LecturerImportCandidate[],
  ): Promise<LecturerImportPreviewResult>;
};
