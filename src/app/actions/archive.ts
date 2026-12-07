"use server";

import { revalidatePath } from "next/cache";
import type { ArchiveMutation, DeleteArchiveInput } from "@/modules/archive";
import type { Result } from "@/modules/shared";
import { archiveRemoveService } from "@/server/archive";
import { requireAdministrator } from "@/server/identity";
import { createArchiveActionHandlers } from "./archive-handler";

const archiveActions = createArchiveActionHandlers({
  requireAdministrator,
  archiveService: archiveRemoveService,
  revalidatePath,
});

export async function removeArchiveAction(
  input: DeleteArchiveInput,
): Promise<Result<ArchiveMutation>> {
  return archiveActions.removeArchive(input);
}
