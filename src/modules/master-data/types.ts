import type { Administrator } from "@/modules/identity";
import type { Download, Page, Result } from "@/modules/shared";
import type { ClassCreationOptionsFilters } from "./course-schemas";

export type UUID = string;

export type DateTime = string;

export type ProgramLevel = "PPDGS" | "S2" | "S3";

export type StudentStatus = "aktif" | "cuti" | "lulus" | "mengundurkan_diri";

export type MasterEntity = "program" | "semester" | "course" | "student" | "lecturer";

export type ImportKind = "student" | "lecturer";

export type DownloadFormat = "csv" | "xlsx";

export type ParsedStudentImportRow = {
  row: number;
  nim: string;
  name: string;
  programCode: string;
  cohortYear: string;
  status: string;
  email: string;
  phone: string;
};

export type ParsedLecturerImportRow = {
  row: number;
  nip: string;
  name: string;
  department: string;
};

export type ParsedMasterImport =
  | { kind: "student"; rows: ParsedStudentImportRow[] }
  | { kind: "lecturer"; rows: ParsedLecturerImportRow[] };

type AuditFields = {
  id: UUID;
  createdAt: DateTime;
  updatedAt: DateTime;
};

export type ProgramDto = AuditFields & {
  code: string;
  name: string;
  level: ProgramLevel;
  defaultCapacity: number;
};

export type SemesterDto = AuditFields & {
  startYear: number;
  endYear: number;
  term: "Ganjil" | "Genap";
  active: boolean;
};

export type CourseDto = AuditFields & {
  code: string;
  name: string;
  programId: UUID;
};

export type StudentDto = AuditFields & {
  nim: string;
  name: string;
  cohortYear: number;
  programId: UUID;
  status: StudentStatus;
  email: string | null;
  phone: string | null;
};

export type LecturerDto = AuditFields & {
  nip: string;
  name: string;
  department: string;
  active: boolean;
};

export type MasterDto = ProgramDto | SemesterDto | CourseDto | StudentDto | LecturerDto;

export type { Page } from "@/modules/shared";

export type MasterFilters = {
  page?: number;
  limit?: number;
  search?: string;
  level?: ProgramLevel;
  programId?: UUID;
  cohortYear?: number;
  status?: StudentStatus;
  active?: boolean;
  department?: string;
};

export type CreateInput =
  | { code: string; name: string; level: ProgramLevel; defaultCapacity: number }
  | { startYear: number; endYear: number; term: "Ganjil" | "Genap"; active?: boolean }
  | { code: string; name: string; programId: UUID }
  | {
      nim: string;
      name: string;
      cohortYear: number;
      programId: UUID;
      status?: StudentStatus;
      email?: string | null;
      phone?: string | null;
    }
  | { nip: string; name: string; department: string; active?: boolean };

export type UpdateInput = Partial<CreateInput>;

export type EligibleStudentFilters = Pick<
  MasterFilters,
  "page" | "limit" | "programId" | "cohortYear" | "search"
> & {
  excludedStudentIds: UUID[];
};

export type ClassCreationOptions = {
  semesters: SemesterDto[];
  programs: ProgramDto[];
  courses: CourseDto[];
};

export type DashboardCounts = { programCount: number; activeStudentCount: number };

export type ImportIssue = { row: number; field: string; message: string };

export type ImportReport = { inserted: number; failed: number; issues: ImportIssue[] };

export type ImportPreviewRowOutcome = "valid" | "skipped" | "failed";

export type ImportPreviewRow = {
  row: number;
  identifier: string;
  name: string;
  department: string | null;
  outcome: ImportPreviewRowOutcome;
  reason: string | null;
};

export type ImportPreview = {
  valid: number;
  skipped: number;
  invalid: number;
  rows: ImportPreviewRow[];
};

export type RemovedMasterDto = { id: UUID };

export type MasterDataRepository = {
  list(entity: MasterEntity, filters?: MasterFilters): Page<MasterDto>;
  get(entity: MasterEntity, id: UUID): MasterDto;
  create(entity: MasterEntity, input: CreateInput): MasterDto;
  update(entity: MasterEntity, id: UUID, changes: UpdateInput): MasterDto;
  remove(entity: MasterEntity, id: UUID): RemovedMasterDto;
  setSemesterActive(id: UUID, active: boolean): SemesterDto;
  activeSemesters(): SemesterDto[];
  classCreationOptions(filters?: ClassCreationOptionsFilters): ClassCreationOptions;
  eligibleStudents(filters: EligibleStudentFilters): Page<StudentDto>;
  eligibleLecturers(filters?: MasterFilters): Page<LecturerDto>;
  dashboardCounts(): DashboardCounts;
  getImportTemplate(kind: ImportKind, format: DownloadFormat): Promise<Download>;
  importMasterRows(importData: ParsedMasterImport): Result<ImportReport>;
};

export type MasterDataService = {
  list(
    actor: Administrator,
    entity: MasterEntity,
    filters?: MasterFilters,
  ): Promise<Result<Page<MasterDto>>>;
  get(actor: Administrator, entity: MasterEntity, id: UUID): Promise<Result<MasterDto>>;
  create(
    actor: Administrator,
    entity: MasterEntity,
    input: CreateInput,
  ): Promise<Result<MasterDto>>;
  update(
    actor: Administrator,
    entity: MasterEntity,
    id: UUID,
    changes: UpdateInput,
  ): Promise<Result<MasterDto>>;
  remove(actor: Administrator, entity: MasterEntity, id: UUID): Promise<Result<RemovedMasterDto>>;
  setSemesterActive(actor: Administrator, id: UUID, active: boolean): Promise<Result<SemesterDto>>;
  activeSemesters(actor: Administrator): Promise<Result<SemesterDto[]>>;
  classCreationOptions(
    actor: Administrator,
    filters?: ClassCreationOptionsFilters,
  ): Promise<Result<ClassCreationOptions>>;
  eligibleStudents(
    actor: Administrator,
    filters: EligibleStudentFilters,
  ): Promise<Result<Page<StudentDto>>>;
  eligibleLecturers(
    actor: Administrator,
    filters?: MasterFilters,
  ): Promise<Result<Page<LecturerDto>>>;
  dashboardCounts(actor: Administrator): Promise<Result<DashboardCounts>>;
  getImportTemplate(
    actor: Administrator,
    kind: ImportKind,
    format: DownloadFormat,
  ): Promise<Result<Download>>;
  importMasterRows(
    actor: Administrator,
    kind: ImportKind,
    file: File,
  ): Promise<Result<ImportReport>>;
  previewMasterRows(
    actor: Administrator,
    kind: ImportKind,
    file: File,
  ): Promise<Result<ImportPreview>>;
};
