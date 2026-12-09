"use server";

import { revalidatePath } from "next/cache";
import type { Administrator } from "@/modules/identity";
import type { LecturerChanges, LecturerInput, LecturerDto, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { lecturerDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";

const lecturerPagePath = "/master-data/dosen";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  return withServerActionWorkPermit(async () => {
    const identity = await requireAdministrator();

    if (!identity.ok) return { ok: false, error: identity.error };

    const result = await operation(identity.data);

    if (result.ok) revalidatePath(lecturerPagePath);

    return result;
  });
}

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
