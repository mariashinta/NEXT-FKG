import type {
  AttendanceScan,
  LecturerAttendanceEntry,
  LecturerAttendanceRow,
  SavedAttendanceCount,
  UUID,
} from "@/modules/attendance";
import type { Result } from "@/modules/shared";

export type AttendanceScreenData = {
  scans: AttendanceScan[];
  scansError?: string;
  rows: LecturerAttendanceRow[];
  totalsError?: string;
};

export type AttendanceUploadHandler = (file: File) => Promise<Result<AttendanceScan>>;

export type AttendanceTotalsHandler = (
  entries: LecturerAttendanceEntry[],
) => Promise<Result<SavedAttendanceCount>>;

export type AttendanceSectionProps = {
  classId: UUID;
  data: AttendanceScreenData;
  onSaveTotals: AttendanceTotalsHandler;
  onUploadScan?: AttendanceUploadHandler;
};

export function previewScanUrl(classId: string, scanId: string, print = false): string {
  const base = `/api/classes/${classId}/attendance-scans/${scanId}/preview`;

  return print ? `${base}?disposition=print` : base;
}
