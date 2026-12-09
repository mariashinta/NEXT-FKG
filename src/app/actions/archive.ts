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
  return archiveOperationActions.getArchiveOperation(classId, requestId);
}

export async function getClassArchiveSnapshotAction(
  classId: UUID,
): Promise<Result<ClassArchiveSnapshot>> {
  return archiveSnapshotActions.getClassArchiveSnapshot(classId);
}

export async function removeArchiveAction(
  input: DeleteArchiveInput,
): Promise<Result<ArchiveMutation>> {
  return archiveActions.removeArchive(input);
}
