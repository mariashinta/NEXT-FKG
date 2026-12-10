"use server";

import { revalidatePath } from "next/cache";
import type { ArchiveMutation, DeleteArchiveInput, UUID } from "@/modules/archive";
import type { Result } from "@/modules/shared";
import {
  archiveHistoryService,
  archiveOperationService,
  archiveRemoveService,
} from "@/server/archive";
import { requireAdministratorAction } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";
import {
  createArchiveActionHandlers,
  createArchiveOperationHandler,
  createArchiveSnapshotHandler,
  type ClassArchiveSnapshot,
} from "./archive-handler";

const archiveActions = createArchiveActionHandlers({
  requireAdministrator: requireAdministratorAction,
  archiveService: archiveRemoveService,
  revalidatePath,
});

const archiveOperationActions = createArchiveOperationHandler({
  requireAdministrator: requireAdministratorAction,
  archiveService: archiveOperationService,
});

const archiveSnapshotActions = createArchiveSnapshotHandler({
  requireAdministrator: requireAdministratorAction,
  archiveService: archiveHistoryService,
  revalidatePath,
});

export async function getArchiveOperationAction(
  classId: UUID,
  requestId: UUID,
): Promise<Result<ArchiveMutation>> {
  return withServerActionWorkPermit(() =>
    archiveOperationActions.getArchiveOperation(classId, requestId),
  );
}

export async function getClassArchiveSnapshotAction(
  classId: UUID,
): Promise<Result<ClassArchiveSnapshot>> {
  return withServerActionWorkPermit(() => archiveSnapshotActions.getClassArchiveSnapshot(classId));
}

export async function removeArchiveAction(
  input: DeleteArchiveInput,
): Promise<Result<ArchiveMutation>> {
  return withServerActionWorkPermit(() => archiveActions.removeArchive(input));
}
