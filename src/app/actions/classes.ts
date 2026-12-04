"use server";

import { revalidatePath } from "next/cache";
import type { ClassChanges, ClassInput, ClassRecord, UUID } from "@/modules/classes";
import type { ClassCreationOptions } from "@/modules/master-data";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import { classesDataService } from "@/server/classes";
import { courseDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  const identity = await requireAdministrator();

  if (!identity.ok) return { ok: false, error: identity.error };

  return operation(identity.data);
}

export async function classCreationOptionsAction(
  programId: UUID,
): Promise<Result<ClassCreationOptions>> {
  return withAdministrator((administrator) =>
    courseDataService.classCreationOptions(administrator, { programId }),
  );
}

export async function createClassAction(input: ClassInput): Promise<Result<ClassRecord>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.createClass(administrator, input),
  );

  if (result.ok) revalidatePath("/kelas");

  return result;
}

export async function updateClassInfoAction(
  classId: UUID,
  changes: ClassChanges,
): Promise<Result<ClassRecord>> {
  const result = await withAdministrator((administrator) =>
    classesDataService.updateClassInfo(administrator, classId, changes),
  );

  if (result.ok) {
    revalidatePath("/kelas");
    revalidatePath(`/kelas/${classId}`);
  }

  return result;
}
