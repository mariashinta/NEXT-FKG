export { attendanceFileTypeSchema, attendanceScanSchema } from "./schemas";

export const ATTENDANCE_FORMAT_GUIDE = "PDF, JPG, JPEG, atau PNG · maksimal 5 MB";

export const ATTENDANCE_MAX_BYTES = 5_242_880;

export function formatAttendanceTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

export function formatAttendanceFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function attendanceRoleText(roles: readonly string[]): string {
  return roles.join(", ");
}

export type {
  AttendanceRole,
  AttendanceScan,
  LecturerAttendance,
  LecturerAttendanceEntry,
  LecturerAttendanceRow,
  UUID,
} from "./types";
