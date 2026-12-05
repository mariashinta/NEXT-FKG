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
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import type { Page } from "@/modules/shared";
import { classesDataService } from "@/server/classes";
import { courseDataService, studentDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  const identity = await requireAdministrator();

  if (!identity.ok) return { ok: false, error: identity.error };

  return operation(identity.data);
}

export async function classCreationOptionsAction(
  programId: UUID,
): Promise<Result<ClassCreationOptions>> {
  return withAdministrator((administrator) =>
    courseDataService.classCreationOptions(administrator, { programId }),
  );
}

export async function createClassAction(input: ClassInput): Promise<Result<ClassRecord>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.createClass(administrator, input),
  );

  if (result.ok) revalidatePath("/kelas");

  return result;
}

export async function updateClassInfoAction(
  classId: UUID,
  changes: ClassChanges,
): Promise<Result<ClassRecord>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.updateClassInfo(administrator, classId, changes),
  );

  if (result.ok) {
    revalidatePath("/kelas");
    revalidatePath(`/kelas/${classId}`);
  }

  return result;
}

export async function setClassPjmkAction(
  classId: UUID,
  lecturerId: UUID,
): Promise<Result<ClassContext>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.setPjmk(administrator, classId, lecturerId),
  );

  if (result.ok) {
    revalidatePath("/kelas");
    revalidatePath(`/kelas/${classId}`);
  }

  return result;
}

export async function addClassLecturersAction(
  classId: UUID,
  lecturerIds: UUID[],
): Promise<Result<ClassContext>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.addLecturers(administrator, classId, lecturerIds),
  );

  if (result.ok) {
    revalidatePath("/kelas");
    revalidatePath(`/kelas/${classId}`);
  }

  return result;
}

export async function removeClassAssignmentAction(
  classId: UUID,
  assignmentId: UUID,
): Promise<Result<ClassContext>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.removeAssignment(administrator, classId, assignmentId),
  );

  if (result.ok) {
    revalidatePath("/kelas");
    revalidatePath(`/kelas/${classId}`);
  }

  return result;
}

export async function loadEligibleClassStudentsAction(
  classId: UUID,
  filters: Omit<EligibleStudentFilters, "excludedStudentIds">,
): Promise<Result<Page<StudentDto>>> {
  return withAdministrator(async (administrator) => {
    const roster = await classesDataService.listActiveRoster(administrator, classId);

    if (!roster.ok) return { ok: false, error: roster.error };

    return studentDataService.eligibleStudents(administrator, {
      ...filters,
      excludedStudentIds: roster.data.students.map((student) => student.studentId),
    });
  });
}

export async function addClassStudentsAction(
  classId: UUID,
  studentIds: UUID[],
): Promise<Result<ActiveRoster>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.addStudents(administrator, classId, studentIds),
  );

  if (result.ok) {
    revalidatePath("/kelas");
    revalidatePath(`/kelas/${classId}`);
  }

  return result;
}

export async function removeClassStudentAction(
  classId: UUID,
  studentId: UUID,
): Promise<Result<ActiveRoster>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.removeStudent(administrator, classId, studentId),
  );

  if (result.ok) {
    revalidatePath("/kelas");
    revalidatePath(`/kelas/${classId}`);
  }

  return result;
}
