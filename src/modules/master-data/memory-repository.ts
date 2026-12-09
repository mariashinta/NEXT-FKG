import { csvDownload, emptyPage, failure } from "@/modules/shared";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { lecturerImportHeaders, studentImportHeaders } from "./import-reader";
import { downloadSchema, masterDtoSchema, semesterDtoSchema } from "./schemas";
import { masterDataMocks } from "./mocks";
import { MemoryCourseStore } from "./memory-course-store";
import { MemoryProgramStudentStore } from "./memory-program-student-store";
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
  ProgramDto,
  RemovedMasterDto,
  SemesterDto,
  StudentDto,
  UUID,
  UpdateInput,
} from "./types";

export type MemoryMasterDataSeed = {
  programs?: ProgramDto[];
  semesters?: SemesterDto[];
  students?: StudentDto[];
};

export class MemoryMasterDataRepository implements MasterDataRepository {
  private readonly semesters = new Map<UUID, SemesterDto>();

  private readonly courses = new MemoryCourseStore();

  private readonly programsAndStudents: MemoryProgramStudentStore;

  constructor(seed: MemoryMasterDataSeed = {}) {
    this.programsAndStudents = new MemoryProgramStudentStore(seed.programs, seed.students);

    for (const semester of seed.semesters ?? []) {
      const parsed = semesterDtoSchema.parse(semester);
      this.semesters.set(parsed.id, parsed);
    }
  }

  list(entity: MasterEntity, filters?: MasterFilters): Page<MasterDto> {
    if (entity === "program") return this.programsAndStudents.listPrograms(filters);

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

    if (entity === "student") return this.programsAndStudents.listStudents(filters);

    masterDtoSchema.parse(masterDataMocks[entity]);

    return emptyPage<MasterDto>();
  }

  get(entity: MasterEntity, id: UUID): MasterDto {
    if (entity === "program") return this.programsAndStudents.getProgram(id);

    if (entity === "semester") return this.semesters.get(id) ?? masterDataMocks.semester;

    if (entity === "student") return this.programsAndStudents.getStudent(id);

    if (entity === "course") return this.courses.get(id);

    return masterDtoSchema.parse(masterDataMocks[entity]);
  }

  create(entity: MasterEntity, input: CreateInput): MasterDto {
    switch (entity) {
      case "program":
        return "defaultCapacity" in input
          ? this.programsAndStudents.createProgram(input)
          : this.get(entity, "68cc047d-0864-4207-a41b-1674139a1fac");
      case "semester":
        return this.createSemester(input);
      case "student":
        return "nim" in input
          ? this.programsAndStudents.createStudent(input)
          : this.get(entity, "68cc047d-0864-4207-a41b-1674139a1fac");
      case "course":
        return "code" in input && "programId" in input
          ? this.courses.create(input)
          : this.get(entity, "68cc047d-0864-4207-a41b-1674139a1fac");
      default:
        return this.get(entity, "68cc047d-0864-4207-a41b-1674139a1fac");
    }
  }

  private createSemester(input: CreateInput): MasterDto {
    if (!("startYear" in input) || !("term" in input)) {
      return this.get("semester", "68cc047d-0864-4207-a41b-1674139a1fac");
    }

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

  update(entity: MasterEntity, id: UUID, changes: UpdateInput): MasterDto {
    if (entity === "semester") return this.updateSemester(id, changes);

    if (entity === "student") return this.programsAndStudents.updateStudent(id, changes);

    if (entity === "course") return this.courses.update(id, changes);

    return this.get(entity, id);
  }

  private updateSemester(id: UUID, changes: UpdateInput): SemesterDto {
    const current = this.semesters.get(id);

    if (!current) return semesterDtoSchema.parse(masterDataMocks.semester);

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

  remove(entity: MasterEntity, id: UUID): RemovedMasterDto {
    if (entity === "program") this.programsAndStudents.removeProgram(id);

    if (entity === "semester") this.semesters.delete(id);

    if (entity === "student") this.programsAndStudents.removeStudent(id);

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
    return this.programsAndStudents.dashboardCounts();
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
