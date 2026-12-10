"use server";

import { revalidatePath } from "next/cache";
import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassInput,
  ClassRecord,
  UUID,
} from "@/modules/classes";
import type {
  ClassCreationOptions,
  EligibleStudentFilters,
  StudentDto,
} from "@/modules/master-data";
import type { Page, Result } from "@/modules/shared";
import { classesDataService } from "@/server/classes";
import { requireAdministratorAction } from "@/server/identity";
import { courseDataService, studentDataService } from "@/server/master-data";
import { createClassActionHandlers } from "./classes-handler";

const classActions = createClassActionHandlers({
  requireAdministrator: requireAdministratorAction,
  classesService: classesDataService,
  courseService: courseDataService,
  studentService: studentDataService,
  revalidatePath,
});

export async function classCreationOptionsAction(
  programId: UUID,
): Promise<Result<ClassCreationOptions>> {
  return classActions.classCreationOptions(programId);
}

export async function createClassAction(input: ClassInput): Promise<Result<ClassRecord>> {
  return classActions.createClass(input);
}

export async function updateClassInfoAction(
  classId: UUID,
  changes: ClassChanges,
): Promise<Result<ClassRecord>> {
  return classActions.updateClassInfo(classId, changes);
}

export async function setClassPjmkAction(
  classId: UUID,
  lecturerId: UUID,
): Promise<Result<ClassContext>> {
  return classActions.setClassPjmk(classId, lecturerId);
}

export async function addClassLecturersAction(
  classId: UUID,
  lecturerIds: UUID[],
): Promise<Result<ClassContext>> {
  return classActions.addClassLecturers(classId, lecturerIds);
}

export async function removeClassAssignmentAction(
  classId: UUID,
  assignmentId: UUID,
): Promise<Result<ClassContext>> {
  return classActions.removeClassAssignment(classId, assignmentId);
}

export async function loadEligibleClassStudentsAction(
  classId: UUID,
  filters: Omit<EligibleStudentFilters, "excludedStudentIds">,
): Promise<Result<Page<StudentDto>>> {
  return classActions.loadEligibleClassStudents(classId, filters);
}

export async function addClassStudentsAction(
  classId: UUID,
  studentIds: UUID[],
): Promise<Result<ActiveRoster>> {
  return classActions.addClassStudents(classId, studentIds);
}

export async function removeClassStudentAction(
  classId: UUID,
  studentId: UUID,
): Promise<Result<ActiveRoster>> {
  return classActions.removeClassStudent(classId, studentId);
}
