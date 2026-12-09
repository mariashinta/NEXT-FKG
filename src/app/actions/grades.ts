"use server";

import { revalidatePath } from "next/cache";
import type { GradeEdits, GradeSheet, SavedGradeCount } from "@/modules/grades";
import type { UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { gradesDataService } from "@/server/grades";
import { requireAdministratorAction } from "@/server/identity";
import { createGradeActionHandlers } from "./grades-handler";

const gradeActions = createGradeActionHandlers({
  requireAdministrator: requireAdministratorAction,
  gradesService: gradesDataService,
  revalidatePath,
});

export async function getGradeSheetAction(classId: UUID): Promise<Result<GradeSheet>> {
  return gradeActions.getGradeSheet(classId);
}

export async function saveGradeEditsAction(
  classId: UUID,
  input: GradeEdits,
): Promise<Result<SavedGradeCount>> {
  return gradeActions.saveGradeEdits(classId, input);
}
