import type { ActiveRoster, UUID } from "@/modules/classes";
import type { EligibleStudentFilters, StudentDto } from "@/modules/master-data";
import type { Page, Result } from "@/modules/shared";

export type EligibleStudentQuery = Omit<EligibleStudentFilters, "excludedStudentIds">;

export type ClassRosterActions = {
  loadEligibleStudents: (filters: EligibleStudentQuery) => Promise<Result<Page<StudentDto>>>;
  addStudents: (studentIds: UUID[]) => Promise<Result<ActiveRoster>>;
  removeStudent: (studentId: UUID) => Promise<Result<ActiveRoster>>;
};
