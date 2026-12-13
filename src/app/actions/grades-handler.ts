import type {
  GradeEdits,
  GradeSheet,
  GradeStatusInput,
  GradesService,
  SavedGradeCount,
  SavedGradeStatus,
} from "@/modules/grades";
import type { Administrator } from "@/modules/identity";
import type { UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

export type GradeActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  gradesService: Pick<GradesService, "getGradeSheet" | "saveGradeEdits" | "saveGradeStatus">;
  revalidatePath(path: string): void;
};

async function withAdministrator<T>(
  requireAdministrator: GradeActionDependencies["requireAdministrator"],
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  const identity = await requireAdministrator();

  if (!identity.ok) return { ok: false, error: identity.error };

  return operation(identity.data);
}

/** Build testable Server Action handlers for reading and saving class grade sheets. */
export function createGradeActionHandlers(dependencies: GradeActionDependencies) {
  return {
    async getGradeSheet(classId: UUID): Promise<Result<GradeSheet>> {
      return withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.gradesService.getGradeSheet(administrator, classId),
      );
    },
    async saveGradeEdits(classId: UUID, input: GradeEdits): Promise<Result<SavedGradeCount>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.gradesService.saveGradeEdits(administrator, classId, input),
      );

      if (result.ok) {
        dependencies.revalidatePath(`/kelas/${classId}`);
        dependencies.revalidatePath(`/kelas/${classId}/nilai`);
        dependencies.revalidatePath(`/kelas/${classId}/dhu`);
      }

      return result;
    },
    async saveGradeStatus(
      classId: UUID,
      input: GradeStatusInput,
    ): Promise<Result<SavedGradeStatus>> {
      const result = await withAdministrator(dependencies.requireAdministrator, (administrator) =>
        dependencies.gradesService.saveGradeStatus(administrator, classId, input),
      );

      if (result.ok) {
        dependencies.revalidatePath(`/kelas/${classId}/nilai`);
      }

      return result;
    },
  };
}
