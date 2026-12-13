import type { ImportIssue, StudentStatus, UUID } from "./types";

export type StudentImportCandidate = {
  row: number;
  nim: string;
  name: string;
  programCode: string;
  cohortYear: number;
  status: StudentStatus;
  email: string | null;
  phone: string | null;
};

export type StudentImportStorageResult = { inserted: number; issues: ImportIssue[] };

export type StudentImportPreviewResult = {
  duplicates: ImportIssue[];
  failures: ImportIssue[];
};

export type StudentImportRepository = {
  importStudents(
    actorId: UUID,
    rows: StudentImportCandidate[],
  ): Promise<StudentImportStorageResult>;
  previewStudents(
    actorId: UUID,
    rows: StudentImportCandidate[],
  ): Promise<StudentImportPreviewResult>;
};
