import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassInput,
  ClassPickerFilters,
  ClassPickerOptions,
  ClassRecord,
  ClassesService,
  UUID,
} from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import type {
  ClassCreationOptions,
  CourseService,
  EligibleStudentFilters,
  StudentDto,
  StudentService,
} from "@/modules/master-data";
import type { Page, Result } from "@/modules/shared";

export type ClassActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  classesService: Pick<
    ClassesService,
    | "createClass"
    | "updateClassInfo"
    | "listClassPickerOptions"
    | "setPjmk"
    | "addLecturers"
    | "removeAssignment"
    | "listActiveRoster"
    | "addStudents"
    | "removeStudent"
  >;
  courseService: Pick<CourseService, "classCreationOptions">;
  studentService: Pick<StudentService, "eligibleStudents">;
  revalidatePath(path: string): void;
};

async function withAdministrator<T>(
  requireAdministrator: ClassActionDependencies["requireAdministrator"],
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  const identity = await requireAdministrator();

  if (!identity.ok) return { ok: false, error: identity.error };

  return operation(identity.data);
}

function revalidateClassViews(
  revalidatePath: ClassActionDependencies["revalidatePath"],
  classId: UUID,
): void {
  revalidatePath("/kelas");
  revalidatePath(`/kelas/${classId}`);
  revalidatePath(`/kelas/${classId}/dhk`);
  revalidatePath(`/kelas/${classId}/dhu`);
  revalidatePath(`/kelas/${classId}/nilai`);
}

/** Build testable Server Action handlers for class management, roster, and assignments. */
export function createClassActionHandlers(dependencies: ClassActionDependencies) {
  return {
    async classCreationOptions(programId: UUID): Promise<Result<ClassCreationOptions>> {
      return withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.courseService.classCreationOptions(administrator, { programId }),
      );
    },

    async listClassPickerOptions(filters: ClassPickerFilters): Promise<Result<ClassPickerOptions>> {
      return withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.listClassPickerOptions(administrator, filters),
      );
    },

    async createClass(input: ClassInput): Promise<Result<ClassRecord>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.createClass(administrator, input),
      );

      if (result.ok) dependencies.revalidatePath("/kelas");

      return result;
    },

    async updateClassInfo(classId: UUID, changes: ClassChanges): Promise<Result<ClassRecord>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.updateClassInfo(administrator, classId, changes),
      );

      if (result.ok) revalidateClassViews(dependencies.revalidatePath, classId);

      return result;
    },

    async setClassPjmk(classId: UUID, lecturerId: UUID): Promise<Result<ClassContext>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.setPjmk(administrator, classId, lecturerId),
      );

      if (result.ok) revalidateClassViews(dependencies.revalidatePath, classId);

      return result;
    },

    async addClassLecturers(classId: UUID, lecturerIds: UUID[]): Promise<Result<ClassContext>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.addLecturers(administrator, classId, lecturerIds),
      );

      if (result.ok) revalidateClassViews(dependencies.revalidatePath, classId);

      return result;
    },

    async removeClassAssignment(classId: UUID, assignmentId: UUID): Promise<Result<ClassContext>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.removeAssignment(administrator, classId, assignmentId),
      );

      if (result.ok) revalidateClassViews(dependencies.revalidatePath, classId);

      return result;
    },

    async loadEligibleClassStudents(
      classId: UUID,
      filters: Omit<EligibleStudentFilters, "excludedStudentIds">,
    ): Promise<Result<Page<StudentDto>>> {
      return withAdministrator(dependencies.requireAdministrator, async (administrator) => {
        const roster = await dependencies.classesService.listActiveRoster(administrator, classId);

        if (!roster.ok) return { ok: false, error: roster.error };

        return dependencies.studentService.eligibleStudents(administrator, {
          ...filters,
          excludedStudentIds: roster.data.students.map((student) => student.studentId),
        });
      });
    },

    async addClassStudents(classId: UUID, studentIds: UUID[]): Promise<Result<ActiveRoster>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.addStudents(administrator, classId, studentIds),
      );

      if (result.ok) revalidateClassViews(dependencies.revalidatePath, classId);

      return result;
    },

    async removeClassStudent(classId: UUID, studentId: UUID): Promise<Result<ActiveRoster>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.classesService.removeStudent(administrator, classId, studentId),
      );

      if (result.ok) revalidateClassViews(dependencies.revalidatePath, classId);

      return result;
    },
  };
}
