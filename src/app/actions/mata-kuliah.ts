"use server";

import { revalidatePath } from "next/cache";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import type { CourseChanges, CourseInput } from "@/modules/master-data";
import type { CourseDto, UUID } from "@/modules/master-data";
import { courseDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";

const coursePagePath = "/master-data/mata-kuliah";

async function withAdministrator<T>(
  operation: (administrator: Administrator) => Promise<Result<T>>,
): Promise<Result<T>> {
  return withServerActionWorkPermit(async () => {
    const identity = await requireAdministrator();

    if (!identity.ok) return { ok: false, error: identity.error };

    const result = await operation(identity.data);

    if (result.ok) revalidatePath(coursePagePath);

    return result;
  });
}

export async function createCourseAction(input: CourseInput): Promise<Result<CourseDto>> {
  return withAdministrator((administrator) => courseDataService.create(administrator, input));
}

export async function updateCourseAction(
  id: UUID,
  changes: CourseChanges,
): Promise<Result<CourseDto>> {
  return withAdministrator((administrator) => courseDataService.update(administrator, id, changes));
}

export async function removeCourseAction(id: UUID): Promise<Result<{ id: UUID }>> {
  return withAdministrator((administrator) => courseDataService.remove(administrator, id));
}
