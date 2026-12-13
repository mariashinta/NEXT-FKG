export { createMasterDataService } from "./service";

export { createProgramService } from "./program-service";

export { createSemesterService } from "./semester-service";

export { createLecturerService } from "./lecturer-service";

export { createStudentService } from "./student-service";

export { createStudentImportService } from "./student-import-service";

export type { StudentImportService } from "./student-import-service";

export { createLecturerImportService } from "./lecturer-import-service";

export type { LecturerImportService } from "./lecturer-import-service";

export type {
  LecturerImportCandidate,
  LecturerImportPreviewResult,
  LecturerImportRepository,
  LecturerImportStorageResult,
} from "./lecturer-import-repository";

export type {
  StudentImportCandidate,
  StudentImportPreviewResult,
  StudentImportRepository,
  StudentImportStorageResult,
} from "./student-import-repository";

export { createCourseService } from "./course-service";

export {
  DashboardCountsRepositoryError,
  type DashboardCountsRepository,
  type DashboardCountsRepositoryErrorCode,
} from "./dashboard-counts-repository";

export {
  createDashboardCountsService,
  type DashboardCountsService,
} from "./dashboard-counts-service";

export type { MasterDataService } from "./types";

export type { ProgramService } from "./program-service";

export type { SemesterService } from "./semester-service";

export type { LecturerService } from "./lecturer-service";

export type { StudentService } from "./student-service";

export type { CourseService } from "./course-service";

export type { ProgramRepository } from "./program-repository";

export type { SemesterRepository } from "./semester-repository";

export type { LecturerRepository } from "./lecturer-repository";

export type { LecturerSummary } from "./lecturer-repository";

export type { StudentRepository } from "./student-repository";

export type { CourseRepository } from "./course-repository";

export type {
  ClassCreationOptionsFilters,
  CourseChanges,
  CourseFilters,
  CourseInput,
} from "./course-schemas";

export type { ProgramChanges, ProgramFilters, ProgramInput } from "./schemas";

export type {
  SemesterChanges,
  SemesterFilters,
  SemesterInput,
  SemesterListFilters,
} from "./schemas";

export type { StudentChanges, StudentFilters, StudentInput } from "./schemas";

export type {
  EligibleLecturerFilters,
  LecturerChanges,
  LecturerFilters,
  LecturerInput,
} from "./schemas";

export { semesterChangesSchema, semesterFiltersSchema, semesterInputSchema } from "./schemas";

export {
  studentChangesSchema,
  studentFiltersSchema,
  studentInputSchema,
  studentStatusSchema,
} from "./schemas";

export { eligibleStudentFiltersSchema } from "./eligible-student-schemas";

export {
  eligibleLecturerFiltersSchema,
  lecturerChangesSchema,
  lecturerFiltersSchema,
  lecturerInputSchema,
} from "./schemas";

export {
  classCreationOptionsFiltersSchema,
  courseChangesSchema,
  courseFiltersSchema,
  courseInputSchema,
} from "./course-schemas";

export { MemoryMasterDataRepository } from "./memory-repository";

export {
  MAX_IMPORT_COLUMNS,
  MAX_IMPORT_ROWS,
  MAX_IMPORT_SIZE_BYTES,
  MAX_IMPORT_UNCOMPRESSED_BYTES,
} from "./import-file-limits";

export { readMasterImportFile, readMasterImportUpload } from "./import-reader";

export type { ImportFileReadResult } from "./import-reader";

export { dashboardCountsSchema } from "./dashboard-counts-schemas";

export { downloadSchema, masterDtoSchema, programDtoSchema } from "./schemas";

export { importPreviewSchema, importReportSchema } from "./import-contract";

export { programChangesSchema, programFiltersSchema, programInputSchema } from "./schemas";

export { masterDataMocks } from "./mocks";

export type {
  ClassCreationOptions,
  CourseDto,
  CreateInput,
  DashboardCounts,
  EligibleStudentFilters,
  ImportKind,
  ImportPreview,
  ImportPreviewRow,
  ImportPreviewRowOutcome,
  ImportReport,
  LecturerDto,
  MasterDataRepository,
  MasterDto,
  MasterEntity,
  MasterFilters,
  RemovedMasterDto,
  Page,
  ParsedLecturerImportRow,
  ParsedMasterImport,
  ParsedStudentImportRow,
  ProgramDto,
  SemesterDto,
  StudentDto,
  StudentStatus,
  UUID,
} from "./types";
