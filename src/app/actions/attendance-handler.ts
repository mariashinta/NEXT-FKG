import type {
  AttendanceService,
  LecturerAttendanceEntry,
  SavedAttendanceCount,
} from "@/modules/attendance";
import type { Administrator } from "@/modules/identity";
import type { UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

export type AttendanceActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  attendanceService: Pick<AttendanceService, "saveLecturerAttendance">;
  revalidatePath(path: string): void;
};

export function createAttendanceActionHandlers(dependencies: AttendanceActionDependencies) {
  return {
    async saveLecturerAttendance(
      classId: UUID,
      entries: LecturerAttendanceEntry[],
    ): Promise<Result<SavedAttendanceCount>> {
      const identity = await dependencies.requireAdministrator();

      if (!identity.ok) return { ok: false, error: identity.error };

      const result = await dependencies.attendanceService.saveLecturerAttendance(
        identity.data,
        classId,
        entries,
      );

      if (result.ok) {
        dependencies.revalidatePath(`/kelas/${classId}/dosen`);
      }

      return result;
    },
  };
}
