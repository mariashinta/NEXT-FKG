"use server";

import { revalidatePath } from "next/cache";
import type { ArchiveMutation, DeleteArchiveInput, UUID } from "@/modules/archive";
import type { Result } from "@/modules/shared";
import { archiveOperationService, archiveRemoveService } from "@/server/archive";
import { requireAdministrator } from "@/server/identity";
import { createArchiveActionHandlers, createArchiveOperationHandler } from "./archive-handler";

const archiveActions = createArchiveActionHandlers({
  requireAdministrator,
  archiveService: archiveRemoveService,
  revalidatePath,
});

const archiveOperationActions = createArchiveOperationHandler({
  requireAdministrator,
  archiveService: archiveOperationService,
});

export async function getArchiveOperationAction(
  classId: UUID,
  requestId: UUID,
): Promise<Result<ArchiveMutation>> {
  return archiveOperationActions.getArchiveOperation(classId, requestId);
}

export async function removeArchiveAction(
  input: DeleteArchiveInput,
): Promise<Result<ArchiveMutation>> {
  return archiveActions.removeArchive(input);
}
