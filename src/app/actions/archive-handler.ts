import type { ArchiveMutation, ArchiveService, DeleteArchiveInput, UUID } from "@/modules/archive";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";

export type ArchiveActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  archiveService: Pick<ArchiveService, "remove">;
  revalidatePath(path: string): void;
};

export type ArchiveOperationActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  archiveService: Pick<ArchiveService, "getOperation">;
};

function revalidateArchiveViews(
  revalidatePath: ArchiveActionDependencies["revalidatePath"],
  classId: string,
): void {
  const normalizedClassId = classId.toLowerCase();

  revalidatePath(`/kelas/${normalizedClassId}`);
  revalidatePath(`/kelas/${normalizedClassId}/arsip`);
  revalidatePath("/arsip/verifikasi");
  revalidatePath("/dashboard");
}

/** Build testable Server Action handler for reading archive operation status. */
export function createArchiveOperationHandler(dependencies: ArchiveOperationActionDependencies) {
  return {
    async getArchiveOperation(classId: UUID, requestId: UUID): Promise<Result<ArchiveMutation>> {
      const identity = await dependencies.requireAdministrator();

      if (!identity.ok) return { ok: false, error: identity.error };

      return dependencies.archiveService.getOperation(identity.data, classId, requestId);
    },
  };
}

/** Build testable Server Action handlers for archive entry mutations. */
export function createArchiveActionHandlers(dependencies: ArchiveActionDependencies) {
  return {
    async removeArchive(input: DeleteArchiveInput): Promise<Result<ArchiveMutation>> {
      const identity = await dependencies.requireAdministrator();

      if (!identity.ok) return { ok: false, error: identity.error };

      const result = await dependencies.archiveService.remove(identity.data, input);

      if (result.ok && result.data.status === "completed") {
        revalidateArchiveViews(dependencies.revalidatePath, input.classId);
      }

      return result;
    },
  };
}
