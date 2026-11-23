import { csvDownload, emptyPage, failure } from "@/modules/shared";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { lecturerImportHeaders, studentImportHeaders } from "./import-reader";
import { downloadSchema, masterDtoSchema, semesterDtoSchema } from "./schemas";
import { masterDataMocks, mockClassCreationOptions, mockDashboardCounts } from "./mocks";
import { MemoryCourseStore } from "./memory-course-store";
import type { ClassCreationOptionsFilters } from "./course-schemas";
import type { Download, Result } from "@/modules/shared";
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
  ParsedMasterImport,
  RemovedMasterDto,
  SemesterDto,
  StudentDto,
  UUID,
  UpdateInput,
} from "./types";

export class MemoryMasterDataRepository implements MasterDataRepository {
  private readonly semesters = new Map<UUID, SemesterDto>();

  private readonly courses = new MemoryCourseStore();

  list(entity: MasterEntity, filters?: MasterFilters): Page<MasterDto> {
    if (entity === "semester") {
      const page = filters?.page ?? 1;
      const limit = filters?.limit ?? 25;

      const semesters = [...this.semesters.values()]
        .filter((semester) => filters?.active === undefined || semester.active === filters.active)
        .sort((first, second) => {
          if (first.startYear !== second.startYear) return second.startYear - first.startYear;

          if (first.term !== second.term) return first.term === "Ganjil" ? -1 : 1;

          return first.id.localeCompare(second.id);
        });

      return {
        items: semesters.slice((page - 1) * limit, page * limit),
        page,
        limit,
        total: semesters.length,
      };
    }

    if (entity === "course") {
      return this.courses.list(filters);
    }

    masterDtoSchema.parse(masterDataMocks[entity]);

    return emptyPage<MasterDto>();
  }

  get(entity: MasterEntity, id: UUID): MasterDto {
    if (entity === "semester") return this.semesters.get(id) ?? masterDataMocks.semester;

    if (entity === "course") return this.courses.get(id);

    return masterDtoSchema.parse(masterDataMocks[entity]);
  }

  create(entity: MasterEntity, input: CreateInput): MasterDto {
    if (entity === "semester" && "startYear" in input && "endYear" in input && "term" in input) {
      const timestamp = new Date().toISOString();

      const semester = semesterDtoSchema.parse({
        id: randomUUID(),
        startYear: input.startYear,
        endYear: input.endYear,
        term: input.term,
        active: input.active ?? false,
        createdAt: timestamp,
        updatedAt: timestamp,
      });

      this.semesters.set(semester.id, semester);

      return semester;
    }

    if (entity === "course" && "code" in input && "programId" in input) {
      return this.courses.create(input);
    }

    return this.get(entity, "68cc047d-0864-4207-a41b-1674139a1fac");
  }

  update(entity: MasterEntity, id: UUID, changes: UpdateInput): MasterDto {
    if (entity === "semester") {
      const current = this.semesters.get(id);

      if (!current) return masterDataMocks.semester;

      const updated = semesterDtoSchema.parse({
        ...current,
        startYear:
          "startYear" in changes ? (changes.startYear ?? current.startYear) : current.startYear,
        endYear: "endYear" in changes ? (changes.endYear ?? current.endYear) : current.endYear,
        term: "term" in changes ? (changes.term ?? current.term) : current.term,
        updatedAt: new Date().toISOString(),
      });

      this.semesters.set(id, updated);

      return updated;
    }

    if (entity === "course") {
      return this.courses.update(id, changes);
    }

    return this.get(entity, id);
  }

  remove(entity: MasterEntity, id: UUID): RemovedMasterDto {
    if (entity === "course") this.courses.remove(id);

    return { id };
  }

  setSemesterActive(id: UUID, active: boolean): SemesterDto {
    const current = this.semesters.get(id);

    if (!current) return semesterDtoSchema.parse({ ...masterDataMocks.semester, active });

    const updated = semesterDtoSchema.parse({
      ...current,
      active,
      updatedAt: new Date().toISOString(),
    });

    this.semesters.set(id, updated);

    return updated;
  }

  activeSemesters(): SemesterDto[] {
    return [...this.semesters.values()]
      .filter((semester) => semester.active)
      .sort((first, second) => {
        if (first.startYear !== second.startYear) return second.startYear - first.startYear;

        if (first.term !== second.term) return first.term === "Ganjil" ? -1 : 1;

        return first.id.localeCompare(second.id);
      });
  }

  classCreationOptions(filters?: ClassCreationOptionsFilters): ClassCreationOptions {
    return this.courses.classCreationOptions(filters?.programId, this.activeSemesters());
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
    if (format === "csv") {
      const fileName =
        kind === "student" ? "template-import-mahasiswa.csv" : "template-import-dosen.csv";

      const headers =
        kind === "student"
          ? `${studentImportHeaders.join(",")}\n`
          : `${lecturerImportHeaders.join(",")}\n`;

      return downloadSchema.parse(csvDownload(fileName, headers));
    }

    const label = kind === "student" ? "mahasiswa" : "dosen";
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Templat Impor");
    worksheet.addRow(kind === "student" ? studentImportHeaders : lecturerImportHeaders);
    worksheet.getColumn(1).numFmt = "@";
    const buffer = await workbook.xlsx.writeBuffer();

    return downloadSchema.parse({
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      fileName: `template-import-${label}.xlsx`,
      bytes: new Uint8Array(buffer),
    });
  }

  importMasterRows(_importData: ParsedMasterImport): Result<ImportReport> {
    return failure("DEPENDENCY_UNAVAILABLE", "Penyimpanan impor belum tersedia.");
  }
}
