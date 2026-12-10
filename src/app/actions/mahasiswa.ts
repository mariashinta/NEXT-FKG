"use server";

import { revalidatePath } from "next/cache";
import type { StudentChanges, StudentInput } from "@/modules/master-data";
import type { StudentDto, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { studentDataService } from "@/server/master-data";
import { requireAdministratorAction } from "@/server/identity";
import { createMasterDataActionRunner } from "./master-data-handler";

const withAdministrator = createMasterDataActionRunner({
  requireAdministrator: requireAdministratorAction,
  revalidatePath,
  pagePath: "/master-data/mahasiswa",
});

export async function createStudentAction(input: StudentInput): Promise<Result<StudentDto>> {
  return withAdministrator((administrator) => studentDataService.create(administrator, input));
}

export async function updateStudentAction(
  id: UUID,
  changes: StudentChanges,
): Promise<Result<StudentDto>> {
  return withAdministrator((administrator) =>
    studentDataService.update(administrator, id, changes),
  );
}

export async function removeStudentAction(id: UUID): Promise<Result<{ id: UUID }>> {
  return withAdministrator((administrator) => studentDataService.remove(administrator, id));
}
