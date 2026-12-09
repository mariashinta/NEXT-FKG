"use server";

import { revalidatePath } from "next/cache";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import type { ProgramChanges, ProgramInput } from "@/modules/master-data";
import type { ProgramDto, UUID } from "@/modules/master-data";
import { programDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";

const programPagePath = "/master-data/program-studi";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  return withServerActionWorkPermit(async () => {
    const identity = await requireAdministrator();

    if (!identity.ok) return { ok: false, error: identity.error };

    const result = await operation(identity.data);

    if (result.ok) revalidatePath(programPagePath);

    return result;
  });
}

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
