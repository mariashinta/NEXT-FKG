"use server";

import { revalidatePath } from "next/cache";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import type { ProgramChanges, ProgramInput } from "@/modules/master-data";
import type { ProgramDto, UUID } from "@/modules/master-data";
import { programDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";

const programPagePath = "/master-data/program-studi";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  const identity = await requireAdministrator();

  if (!identity.ok) return { ok: false, error: identity.error };

  return operation(identity.data);
}

async function withProgramMutation<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  const result = await withAdministrator(operation);

  if (result.ok) revalidatePath(programPagePath);

  return result;
}

export async function getProgramAction(id: UUID): Promise<Result<ProgramDto>> {
  return withAdministrator((administrator) => programDataService.get(administrator, id));
}

export async function getProgramListPageAction(id: UUID): Promise<Result<number>> {
  return withAdministrator((administrator) => programDataService.findListPage(administrator, id));
}

export async function createProgramAction(input: ProgramInput): Promise<Result<ProgramDto>> {
  return withProgramMutation((administrator) => programDataService.create(administrator, input));
}

export async function updateProgramAction(
  id: UUID,
  changes: ProgramChanges,
): Promise<Result<ProgramDto>> {
  return withProgramMutation((administrator) =>
    programDataService.update(administrator, id, changes),
  );
}

export async function removeProgramAction(id: UUID): Promise<Result<{ id: UUID }>> {
  return withProgramMutation((administrator) => programDataService.remove(administrator, id));
}
