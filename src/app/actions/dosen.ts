"use server";

import { revalidatePath } from "next/cache";
import type { LecturerChanges, LecturerInput, LecturerDto, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { lecturerDataService } from "@/server/master-data";
import { requireAdministratorAction } from "@/server/identity";
import { createMasterDataActionRunner } from "./master-data-handler";

const withAdministrator = createMasterDataActionRunner({
  requireAdministrator: requireAdministratorAction,
  revalidatePath,
  pagePath: "/master-data/dosen",
});

export async function createLecturerAction(input: LecturerInput): Promise<Result<LecturerDto>> {
  return withAdministrator((administrator) => lecturerDataService.create(administrator, input));
}

export async function updateLecturerAction(
  id: UUID,
  changes: LecturerChanges,
): Promise<Result<LecturerDto>> {
  return withAdministrator((administrator) =>
    lecturerDataService.update(administrator, id, changes),
  );
}

export async function removeLecturerAction(id: UUID): Promise<Result<{ id: UUID }>> {
  return withAdministrator((administrator) => lecturerDataService.remove(administrator, id));
}
