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

export function previewScanUrl(classId: string, scanId: string): string {
  return `/api/classes/${classId}/attendance-scans/${scanId}/preview`;
}

export function printScanUrl(classId: string, scanId: string): string {
  return `/kelas/${classId}/dosen/cetak/${scanId}`;
}
