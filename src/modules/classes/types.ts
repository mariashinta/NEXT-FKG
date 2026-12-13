import type { z } from "zod";
import type { Administrator } from "@/modules/identity";
import type { Page, Result } from "@/modules/shared";
import type { StudentStatus, UUID } from "@/modules/master-data";
import type {
  classChangesSchema,
  classFiltersSchema,
  classInputSchema,
  classPickerFiltersSchema,
} from "./schemas";

export type { UUID } from "@/modules/master-data";

export type ClassRecord = {
  id: UUID;
  semesterId: UUID;
  programId: UUID;
  courseId: UUID;
  cohortYear: number;
  name: string;
  rosterVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type AssignedLecturer = {
  assignmentId: UUID;
  lecturer: { id: UUID; nip: string; name: string; department: string };
};

export type ClassContext = ClassRecord & {
  semester: {
    id: UUID;
    startYear: number;
    endYear: number;
    term: "Ganjil" | "Genap";
    active: boolean;
  };
  program: { id: UUID; code: string; name: string; level: "PPDGS" | "S2" | "S3" };
  course: { id: UUID; code: string; name: string };
  pjmk: AssignedLecturer | null;
  lecturers: AssignedLecturer[];
  activeStudentCount: number;
};

export type RosterMember = {
  studentId: UUID;
  nim: string;
  name: string;
  programName?: string;
  cohortYear?: number;
  status?: StudentStatus;
};

export type ActiveRoster = { classId: UUID; rosterVersion: number; students: RosterMember[] };

export type ClassDocumentSnapshot = { context: ClassContext; roster: ActiveRoster };

export type ClassDocumentSnapshotReader = {
  getClassDocumentSnapshot(
    actor: Administrator,
    classId: UUID,
  ): Promise<Result<ClassDocumentSnapshot>>;
};

export type RosterSnapshot = { rosterVersion: number; studentIds: UUID[] };

export type ClassFilters = z.input<typeof classFiltersSchema>;

export type ClassFilterData = z.output<typeof classFiltersSchema>;

export type ClassPickerFilters = z.input<typeof classPickerFiltersSchema>;

export type ClassPickerFilterData = z.output<typeof classPickerFiltersSchema>;

export type ClassPickerClass = {
  id: UUID;
  name: string;
  cohortYear: number;
  programId: UUID;
  courseId: UUID;
};

export type ClassPickerProgramOption = { id: UUID; code: string; name: string };

export type ClassPickerCourseOption = { id: UUID; code: string; name: string };

export type ClassPickerOptions = {
  classes: { items: ClassPickerClass[]; total: number };
  programs: ClassPickerProgramOption[];
  courses: ClassPickerCourseOption[];
};

export type ClassInput = z.infer<typeof classInputSchema>;

export type ClassChanges = z.infer<typeof classChangesSchema>;

export type TransactionToken = { id: string };

export type ClassesRepository<TTransaction = TransactionToken> = {
  createClass(actorId: UUID, input: ClassInput): Promise<ClassRecord>;
  updateClassInfo(actorId: UUID, classId: UUID, changes: ClassChanges): Promise<ClassRecord>;
  listClasses(actorId: UUID, filters: ClassFilterData): Promise<Page<ClassContext>>;
  listClassPickerOptions(
    actorId: UUID,
    filters: ClassPickerFilterData,
  ): Promise<ClassPickerOptions>;
  listActiveSemesterClasses(actorId: UUID, limit: number): Promise<ClassContext[]>;
  getClassContext(actorId: UUID, classId: UUID): Promise<ClassContext>;
  getClassDocumentSnapshot(actorId: UUID, classId: UUID): Promise<ClassDocumentSnapshot>;
  setPjmk(actorId: UUID, classId: UUID, lecturerId: UUID): Promise<ClassContext>;
  addLecturers(actorId: UUID, classId: UUID, lecturerIds: UUID[]): Promise<ClassContext>;
  removeAssignment(actorId: UUID, classId: UUID, assignmentId: UUID): Promise<ClassContext>;
  listActiveRoster(actorId: UUID, classId: UUID): Promise<ActiveRoster>;
  countClassesInActiveSemesters(actorId: UUID): Promise<number>;
  lockRosterForGradeWrite(
    actorId: UUID,
    classId: UUID,
    transaction: TTransaction,
  ): Promise<RosterSnapshot>;
  addStudents(actorId: UUID, classId: UUID, studentIds: UUID[]): Promise<ActiveRoster>;
  removeStudent(actorId: UUID, classId: UUID, studentId: UUID): Promise<ActiveRoster>;
};

export type ClassesService<TTransaction = TransactionToken> = {
  createClass(actor: Administrator, input: ClassInput): Promise<Result<ClassRecord>>;
  updateClassInfo(
    actor: Administrator,
    classId: UUID,
    changes: ClassChanges,
  ): Promise<Result<ClassRecord>>;
  listClasses(actor: Administrator, filters?: ClassFilters): Promise<Result<Page<ClassContext>>>;
  listClassPickerOptions(
    actor: Administrator,
    filters: ClassPickerFilters,
  ): Promise<Result<ClassPickerOptions>>;
  getClassContext(actor: Administrator, classId: UUID): Promise<Result<ClassContext>>;
  getClassDocumentSnapshot(
    actor: Administrator,
    classId: UUID,
  ): Promise<Result<ClassDocumentSnapshot>>;
  setPjmk(actor: Administrator, classId: UUID, lecturerId: UUID): Promise<Result<ClassContext>>;
  addLecturers(
    actor: Administrator,
    classId: UUID,
    lecturerIds: UUID[],
  ): Promise<Result<ClassContext>>;
  removeAssignment(
    actor: Administrator,
    classId: UUID,
    assignmentId: UUID,
  ): Promise<Result<ClassContext>>;
  listActiveRoster(actor: Administrator, classId: UUID): Promise<Result<ActiveRoster>>;
  countClassesInActiveSemesters(actor: Administrator): Promise<Result<number>>;
  lockRosterForGradeWrite(
    actor: Administrator,
    classId: UUID,
    transaction: TTransaction,
  ): Promise<Result<RosterSnapshot>>;
  addStudents(
    actor: Administrator,
    classId: UUID,
    studentIds: UUID[],
  ): Promise<Result<ActiveRoster>>;
  removeStudent(
    actor: Administrator,
    classId: UUID,
    studentId: UUID,
  ): Promise<Result<ActiveRoster>>;
};
