import type {
  ArchiveEntry,
  ArchiveMutation,
  ArchiveService,
  DeleteArchiveInput,
  UUID,
} from "@/modules/archive";
import type { Administrator } from "@/modules/identity";
import { success, type Result } from "@/modules/shared";
import { revalidateArchiveViews } from "./archive-revalidation";

export type ClassArchiveSnapshot = {
  entries: ArchiveEntry[];
  lastChangedAt: string | null;
};

export type ArchiveActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  archiveService: Pick<ArchiveService, "remove">;
  revalidatePath(path: string): void;
};

export type ArchiveOperationActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  archiveService: Pick<ArchiveService, "getOperation">;
};

export type ArchiveSnapshotActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  archiveService: Pick<ArchiveService, "listHistory" | "getLastChangedAt">;
  revalidatePath(path: string): void;
};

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

/** Build testable Server Action handler for refreshing class archive history and last-change time. */
export function createArchiveSnapshotHandler(dependencies: ArchiveSnapshotActionDependencies) {
  return {
    async getClassArchiveSnapshot(classId: UUID): Promise<Result<ClassArchiveSnapshot>> {
      const identity = await dependencies.requireAdministrator();

      if (!identity.ok) return { ok: false, error: identity.error };

      const [historyResult, lastChangedAtResult] = await Promise.all([
        dependencies.archiveService.listHistory(identity.data, classId),
        dependencies.archiveService.getLastChangedAt(identity.data, classId),
      ]);

      if (!historyResult.ok) return { ok: false, error: historyResult.error };

      if (!lastChangedAtResult.ok) return { ok: false, error: lastChangedAtResult.error };

      revalidateArchiveViews(dependencies.revalidatePath, classId);

      return success({
        entries: historyResult.data,
        lastChangedAt: lastChangedAtResult.data,
      });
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
