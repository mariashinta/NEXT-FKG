"use server";

import { revalidatePath } from "next/cache";
import type { SemesterChanges, SemesterDto, SemesterInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { semesterDataService } from "@/server/master-data";
import { requireAdministratorAction } from "@/server/identity";
import { createMasterDataActionRunner } from "./master-data-handler";

const withAdministrator = createMasterDataActionRunner({
  requireAdministrator: requireAdministratorAction,
  revalidatePath,
  pagePath: "/master-data/tahun-ajaran",
});

export async function createSemesterAction(input: SemesterInput): Promise<Result<SemesterDto>> {
  return withAdministrator((administrator) => semesterDataService.create(administrator, input));
}

export async function updateSemesterAction(
  id: UUID,
  changes: SemesterChanges,
): Promise<Result<SemesterDto>> {
  return withAdministrator((administrator) =>
    semesterDataService.update(administrator, id, changes),
  );
}

export async function removeSemesterAction(id: UUID): Promise<Result<{ id: UUID }>> {
  return withAdministrator((administrator) => semesterDataService.remove(administrator, id));
}

export async function setSemesterActiveAction(
  id: UUID,
  active: boolean,
): Promise<Result<SemesterDto>> {
  return withAdministrator((administrator) =>
    semesterDataService.setSemesterActive(administrator, id, active),
  );
}
