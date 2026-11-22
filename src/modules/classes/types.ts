import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import type { Page, UUID } from "@/modules/master-data";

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

export type RosterMember = { studentId: UUID; nim: string; name: string };

export type ActiveRoster = { classId: UUID; rosterVersion: number; students: RosterMember[] };

export type RosterSnapshot = { rosterVersion: number; studentIds: UUID[] };

export type ClassFilters = { semesterId?: UUID; programId?: UUID; page?: number; limit?: number };

export type ClassInput = { semesterId: UUID; programId: UUID; courseId: UUID; cohortYear: number };

export type ClassChanges = Partial<Pick<ClassInput, "programId" | "courseId" | "cohortYear">>;

export type TransactionToken = { id: string };

export type ClassesRepository = {
  createClass(input: ClassInput): ClassRecord;
  updateClassInfo(classId: UUID, changes: ClassChanges): ClassRecord;
  listClasses(filters?: ClassFilters): Page<ClassContext>;
  getClassContext(classId: UUID): ClassContext;
  listActiveRoster(classId: UUID): ActiveRoster;
  lockRosterForGradeWrite(classId: UUID, tx: TransactionToken): RosterSnapshot;
  addStudents(classId: UUID, studentIds: UUID[]): ActiveRoster;
  removeStudent(classId: UUID, studentId: UUID): ActiveRoster;
  setPjmk(classId: UUID, lecturerId: UUID): ClassContext;
  addLecturers(classId: UUID, lecturerIds: UUID[]): ClassContext;
  removeAssignment(classId: UUID, assignmentId: UUID): ClassContext;
  countClassesInActiveSemesters(): number;
};

export type ClassesService = {
  createClass(actor: Administrator, input: ClassInput): Promise<Result<ClassRecord>>;
  updateClassInfo(
    actor: Administrator,
    classId: UUID,
    changes: ClassChanges,
  ): Promise<Result<ClassRecord>>;
  listClasses(actor: Administrator, filters?: ClassFilters): Promise<Result<Page<ClassContext>>>;
  getClassContext(actor: Administrator, classId: UUID): Promise<Result<ClassContext>>;
  listActiveRoster(actor: Administrator, classId: UUID): Promise<Result<ActiveRoster>>;
  lockRosterForGradeWrite(
    actor: Administrator,
    classId: UUID,
    tx: TransactionToken,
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
  countClassesInActiveSemesters(actor: Administrator): Promise<Result<number>>;
};
