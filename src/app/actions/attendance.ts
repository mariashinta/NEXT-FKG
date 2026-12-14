"use server";

import { revalidatePath } from "next/cache";
import type { LecturerAttendanceEntry, SavedAttendanceCount } from "@/modules/attendance";
import type { UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { attendanceDataService } from "@/server/attendance";
import { requireAdministratorAction } from "@/server/identity";
import { withServerActionWorkPermit } from "@/server/system/work-gate";
import { createAttendanceActionHandlers } from "./attendance-handler";

const attendanceActions = createAttendanceActionHandlers({
  requireAdministrator: requireAdministratorAction,
  attendanceService: attendanceDataService,
  revalidatePath,
});

export async function saveLecturerAttendanceAction(
  classId: UUID,
  entries: LecturerAttendanceEntry[],
): Promise<Result<SavedAttendanceCount>> {
  return withServerActionWorkPermit(() =>
    attendanceActions.saveLecturerAttendance(classId, entries),
  );
}
