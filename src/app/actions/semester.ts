"use server";

import { revalidatePath } from "next/cache";
import type { Administrator } from "@/modules/identity";
import type { SemesterChanges, SemesterDto, SemesterInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { semesterDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";

const semesterPagePath = "/master-data/tahun-ajaran";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  return withServerActionWorkPermit(async () => {
    const identity = await requireAdministrator();

    if (!identity.ok) return { ok: false, error: identity.error };

    const result = await operation(identity.data);

    if (result.ok) revalidatePath(semesterPagePath);

    return result;
  });
}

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
