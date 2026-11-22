import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { Page } from "@/modules/master-data";
import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassFilters,
  ClassInput,
  ClassRecord,
  ClassesRepository,
  RosterSnapshot,
  ClassesService,
  TransactionToken,
  UUID,
} from "./types";

export function createClassesService(repository: ClassesRepository): ClassesService {
  return {
    async createClass(_actor: Administrator, input: ClassInput): Promise<Result<ClassRecord>> {
      return success(repository.createClass(input));
    },
    async updateClassInfo(
      _actor: Administrator,
      classId: UUID,
      changes: ClassChanges,
    ): Promise<Result<ClassRecord>> {
      return success(repository.updateClassInfo(classId, changes));
    },
    async listClasses(
      _actor: Administrator,
      filters?: ClassFilters,
    ): Promise<Result<Page<ClassContext>>> {
      return success(repository.listClasses(filters));
    },
    async getClassContext(_actor: Administrator, classId: UUID): Promise<Result<ClassContext>> {
      return success(repository.getClassContext(classId));
    },
    async listActiveRoster(_actor: Administrator, classId: UUID): Promise<Result<ActiveRoster>> {
      return success(repository.listActiveRoster(classId));
    },
    async lockRosterForGradeWrite(
      _actor: Administrator,
      classId: UUID,
      tx: TransactionToken,
    ): Promise<Result<RosterSnapshot>> {
      return success(repository.lockRosterForGradeWrite(classId, tx));
    },
    async addStudents(
      _actor: Administrator,
      classId: UUID,
      studentIds: UUID[],
    ): Promise<Result<ActiveRoster>> {
      return success(repository.addStudents(classId, studentIds));
    },
    async removeStudent(
      _actor: Administrator,
      classId: UUID,
      studentId: UUID,
    ): Promise<Result<ActiveRoster>> {
      return success(repository.removeStudent(classId, studentId));
    },
    async setPjmk(
      _actor: Administrator,
      classId: UUID,
      lecturerId: UUID,
    ): Promise<Result<ClassContext>> {
      return success(repository.setPjmk(classId, lecturerId));
    },
    async addLecturers(
      _actor: Administrator,
      classId: UUID,
      lecturerIds: UUID[],
    ): Promise<Result<ClassContext>> {
      return success(repository.addLecturers(classId, lecturerIds));
    },
    async removeAssignment(
      _actor: Administrator,
      classId: UUID,
      assignmentId: UUID,
    ): Promise<Result<ClassContext>> {
      return success(repository.removeAssignment(classId, assignmentId));
    },
    async countClassesInActiveSemesters(_actor: Administrator): Promise<Result<number>> {
      return success(repository.countClassesInActiveSemesters());
    },
  };
}
