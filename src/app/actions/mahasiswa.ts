"use server";

import { revalidatePath } from "next/cache";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import type { StudentChanges, StudentInput } from "@/modules/master-data";
import type { StudentDto, UUID } from "@/modules/master-data";
import { studentDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";

const studentPagePath = "/master-data/mahasiswa";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  return withServerActionWorkPermit(async () => {
    const identity = await requireAdministrator();

    if (!identity.ok) return { ok: false, error: identity.error };

    const result = await operation(identity.data);

    if (result.ok) revalidatePath(studentPagePath);

    return result;
  });
}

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
