import "server-only";
import { createAttendanceService } from "@/modules/attendance";
import { PostgresAttendanceRepository } from "@/modules/attendance/server";
import { createSeaweedFsArchiveObjectStoreFromEnvironment } from "@/modules/archive/server";

export const attendanceDataService = createAttendanceService(
  new PostgresAttendanceRepository(),
  createSeaweedFsArchiveObjectStoreFromEnvironment(),
);
