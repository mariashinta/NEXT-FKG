"use server";

import { revalidatePath } from "next/cache";
import type { CourseChanges, CourseInput } from "@/modules/master-data";
import type { CourseDto, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { courseDataService } from "@/server/master-data";
import { requireAdministratorAction } from "@/server/identity";
import { createMasterDataActionRunner } from "./master-data-handler";

const withAdministrator = createMasterDataActionRunner({
  requireAdministrator: requireAdministratorAction,
  revalidatePath,
  pagePath: "/master-data/mata-kuliah",
});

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
