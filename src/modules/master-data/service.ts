import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import type { ClassCreationOptionsFilters } from "./course-schemas";
import type {
  ClassCreationOptions,
  CreateInput,
  DashboardCounts,
  DownloadFormat,
  EligibleStudentFilters,
  ImportKind,
  ImportPreview,
  ImportReport,
  LecturerDto,
  MasterDataRepository,
  MasterDto,
  MasterEntity,
  MasterFilters,
  Page,
  RemovedMasterDto,
  SemesterDto,
  StudentDto,
  UUID,
  UpdateInput,
  MasterDataService,
} from "./types";
import type { LecturerImportService } from "./lecturer-import-service";
import { studentChangesSchema } from "./schemas";
import type { StudentImportService } from "./student-import-service";
import { StudentRepositoryError } from "./student-repository";

function updateStudentRecord(
  repository: MasterDataRepository,
  id: UUID,
  changes: UpdateInput,
): Result<MasterDto> {
  const parsed = studentChangesSchema.safeParse(changes);

  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali perubahan data mahasiswa.",
        issues: parsed.error.issues.map((issue) => ({
          field: issue.path.map(String).join(".") || "input",
          message: issue.message,
        })),
      },
    };
  }

  try {
    return success(repository.update("student", id, parsed.data));
  } catch (error) {
    if (error instanceof StudentRepositoryError && error.code === "CONFLICT") {
      return failure("CONFLICT", "NIM harus unik. Gunakan NIM yang belum terdaftar.");
    }

    throw error;
  }
}

export function createMasterDataService(
  repository: MasterDataRepository,
  studentImporter?: StudentImportService,
  lecturerImporter?: LecturerImportService,
): MasterDataService {
  return {
    async list(
      _actor: Administrator,
      entity: MasterEntity,
      filters?: MasterFilters,
    ): Promise<Result<Page<MasterDto>>> {
      return success(repository.list(entity, filters));
    },
    async get(_actor: Administrator, entity: MasterEntity, id: UUID): Promise<Result<MasterDto>> {
      return success(repository.get(entity, id));
    },
    async create(
      _actor: Administrator,
      entity: MasterEntity,
      input: CreateInput,
    ): Promise<Result<MasterDto>> {
      return success(repository.create(entity, input));
    },
    async update(
      _actor: Administrator,
      entity: MasterEntity,
      id: UUID,
      changes: UpdateInput,
    ): Promise<Result<MasterDto>> {
      if (entity === "student") return updateStudentRecord(repository, id, changes);

      return success(repository.update(entity, id, changes));
    },
    async remove(
      _actor: Administrator,
      entity: MasterEntity,
      id: UUID,
    ): Promise<Result<RemovedMasterDto>> {
      return success(repository.remove(entity, id));
    },
    async setSemesterActive(
      _actor: Administrator,
      id: UUID,
      active: boolean,
    ): Promise<Result<SemesterDto>> {
      return success(repository.setSemesterActive(id, active));
    },
    async activeSemesters(_actor: Administrator): Promise<Result<SemesterDto[]>> {
      return success(repository.activeSemesters());
    },
    async classCreationOptions(
      _actor: Administrator,
      filters?: ClassCreationOptionsFilters,
    ): Promise<Result<ClassCreationOptions>> {
      return success(repository.classCreationOptions(filters));
    },
    async eligibleStudents(
      _actor: Administrator,
      filters: EligibleStudentFilters,
    ): Promise<Result<Page<StudentDto>>> {
      return success(repository.eligibleStudents(filters));
    },
    async eligibleLecturers(
      _actor: Administrator,
      filters?: MasterFilters,
    ): Promise<Result<Page<LecturerDto>>> {
      return success(repository.eligibleLecturers(filters));
    },
    async dashboardCounts(_actor: Administrator): Promise<Result<DashboardCounts>> {
      return success(repository.dashboardCounts());
    },
    async getImportTemplate(
      _actor: Administrator,
      kind: ImportKind,
      format: DownloadFormat,
    ): Promise<Result<Download>> {
      try {
        return success(await repository.getImportTemplate(kind, format));
      } catch {
        return failure(
          "DEPENDENCY_UNAVAILABLE",
          "Templat impor tidak dapat dibuat. Coba lagi nanti.",
        );
      }
    },
    async importMasterRows(
      actor: Administrator,
      kind: ImportKind,
      file: File,
    ): Promise<Result<ImportReport>> {
      const { readMasterImportUpload } = await import("./import-reader");
      const parsed = await readMasterImportUpload(kind, file);

      if (!parsed.ok) return failure(parsed.error.code, parsed.error.message);

      if (parsed.data.kind === "student" && studentImporter) {
        return studentImporter.importRows(actor, parsed.data.rows);
      }

      if (parsed.data.kind === "lecturer" && lecturerImporter) {
        return lecturerImporter.importRows(actor, parsed.data.rows);
      }

      return repository.importMasterRows(parsed.data);
    },

    async previewMasterRows(
      actor: Administrator,
      kind: ImportKind,
      file: File,
    ): Promise<Result<ImportPreview>> {
      const { readMasterImportUpload } = await import("./import-reader");
      const parsed = await readMasterImportUpload(kind, file);

      if (!parsed.ok) return failure(parsed.error.code, parsed.error.message);

      if (parsed.data.kind === "student" && studentImporter) {
        return studentImporter.previewRows(actor, parsed.data.rows);
      }

      if (parsed.data.kind === "lecturer" && lecturerImporter) {
        return lecturerImporter.previewRows(actor, parsed.data.rows);
      }

      return failure("INTERNAL_ERROR", "Pratinjau impor tidak tersedia.");
    },
  };
}
