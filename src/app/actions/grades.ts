"use server";

import { revalidatePath } from "next/cache";
import type {
  GradeEdits,
  GradeSheet,
  GradeStatusInput,
  SavedGradeCount,
  SavedGradeStatus,
} from "@/modules/grades";
import type { UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { gradesDataService } from "@/server/grades";
import { requireAdministratorAction } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";
import { createGradeActionHandlers } from "./grades-handler";

const gradeActions = createGradeActionHandlers({
  requireAdministrator: requireAdministratorAction,
  gradesService: gradesDataService,
  revalidatePath,
});

export async function getGradeSheetAction(classId: UUID): Promise<Result<GradeSheet>> {
  return withServerActionWorkPermit(() => gradeActions.getGradeSheet(classId));
}

export async function saveGradeEditsAction(
  classId: UUID,
  input: GradeEdits,
): Promise<Result<SavedGradeCount>> {
  return withServerActionWorkPermit(() => gradeActions.saveGradeEdits(classId, input));
}

export async function saveGradeStatusAction(
  classId: UUID,
  input: GradeStatusInput,
): Promise<Result<SavedGradeStatus>> {
  return withServerActionWorkPermit(() => gradeActions.saveGradeStatus(classId, input));
}
