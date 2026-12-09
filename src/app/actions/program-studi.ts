"use server";

import { revalidatePath } from "next/cache";
import type { ProgramChanges, ProgramInput } from "@/modules/master-data";
import type { ProgramDto, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { programDataService } from "@/server/master-data";
import { requireAdministratorAction } from "@/server/identity";
import { createMasterDataActionRunner } from "./master-data-handler";

const withAdministrator = createMasterDataActionRunner({
  requireAdministrator: requireAdministratorAction,
  revalidatePath,
  pagePath: "/master-data/program-studi",
});

export async function createProgramAction(input: ProgramInput): Promise<Result<ProgramDto>> {
  return withAdministrator((administrator) => programDataService.create(administrator, input));
}

export async function updateProgramAction(
  id: UUID,
  changes: ProgramChanges,
): Promise<Result<ProgramDto>> {
  return withAdministrator((administrator) =>
    programDataService.update(administrator, id, changes),
  );
}

export async function removeProgramAction(id: UUID): Promise<Result<{ id: UUID }>> {
  return withAdministrator((administrator) => programDataService.remove(administrator, id));
}
