import { csvDownload, emptyPage } from "@/modules/shared";
import ExcelJS from "exceljs";
import { downloadSchema, importReportSchema, masterDtoSchema, semesterDtoSchema } from "./schemas";
import { masterDataMocks, mockClassCreationOptions, mockDashboardCounts } from "./mocks";
import type { Download } from "@/modules/shared";
import type {
  ClassCreationOptions,
  CreateInput,
  DashboardCounts,
  DownloadFormat,
  EligibleStudentFilters,
  ImportKind,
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
} from "./types";

export class MemoryMasterDataRepository implements MasterDataRepository {
  list(entity: MasterEntity, _filters?: MasterFilters): Page<MasterDto> {
    masterDtoSchema.parse(masterDataMocks[entity]);

    return emptyPage<MasterDto>();
  }

  get(entity: MasterEntity, _id: UUID): MasterDto {
    return masterDtoSchema.parse(masterDataMocks[entity]);
  }

  create(entity: MasterEntity, _input: CreateInput): MasterDto {
    return this.get(entity, "68cc047d-0864-4207-a41b-1674139a1fac");
  }

  update(entity: MasterEntity, id: UUID, _changes: UpdateInput): MasterDto {
    return this.get(entity, id);
  }

  remove(_entity: MasterEntity, id: UUID): RemovedMasterDto {
    return { id };
  }

  setSemesterActive(_id: UUID, active: boolean): SemesterDto {
    return semesterDtoSchema.parse({ ...masterDataMocks.semester, active });
  }

  activeSemesters(): SemesterDto[] {
    return [];
  }

  classCreationOptions(_programId?: UUID): ClassCreationOptions {
    return mockClassCreationOptions();
  }

  eligibleStudents(_filters: EligibleStudentFilters): Page<StudentDto> {
    return emptyPage<StudentDto>();
  }

  eligibleLecturers(_filters?: MasterFilters): Page<LecturerDto> {
    return emptyPage<LecturerDto>();
  }

  dashboardCounts(): DashboardCounts {
    return mockDashboardCounts();
  }

  async getImportTemplate(kind: ImportKind, format: DownloadFormat): Promise<Download> {
    const studentHeaders = [
      "nim",
      "nama",
      "kode_prodi",
      "angkatan",
      "status",
      "email",
      "no_telepon",
    ];

    const lecturerHeaders = ["nip", "nama", "departemen"];

    if (format === "csv") {
      const fileName =
        kind === "student" ? "template-import-mahasiswa.csv" : "template-import-dosen.csv";

      const headers =
        kind === "student" ? `${studentHeaders.join(",")}\n` : `${lecturerHeaders.join(",")}\n`;

      return downloadSchema.parse(csvDownload(fileName, headers));
    }

    const label = kind === "student" ? "mahasiswa" : "dosen";
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Templat Impor");
    worksheet.addRow(kind === "student" ? studentHeaders : lecturerHeaders);
    const buffer = await workbook.xlsx.writeBuffer();

    return downloadSchema.parse({
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      fileName: `template-import-${label}.xlsx`,
      bytes: new Uint8Array(buffer),
    });
  }

  importMasterRows(_kind: ImportKind, _file: Uint8Array): ImportReport {
    return importReportSchema.parse({ inserted: 0, failed: 0, issues: [] });
  }
}
