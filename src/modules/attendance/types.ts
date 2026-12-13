import type { Administrator } from "@/modules/identity";
import type { UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

export type AttendanceFileType = "application/pdf" | "image/jpeg" | "image/png";

export type AttendanceRole = "PJMK" | "Pengampu";

export type AttendanceScan = {
  id: UUID;
  classId: UUID;
  fileName: string;
  fileSize: number;
  fileType: AttendanceFileType;
  uploadedBy: UUID | null;
  createdAt: string;
};

export type AttendanceScanFile = {
  stream: ReadableStream<Uint8Array>;
  size: number;
  contentType: AttendanceFileType;
  fileName: string;
};

export type LecturerAttendanceRow = {
  lecturerId: UUID;
  name: string;
  nip: string;
  roles: AttendanceRole[];
  total: number | null;
};

export type LecturerAttendance = { classId: UUID; rows: LecturerAttendanceRow[] };

export type LecturerAttendanceEntry = { lecturerId: UUID; total: number | null };

export type SavedAttendanceCount = { savedCount: number };

export type PreparedAttendanceScan = {
  id: UUID;
  classId: UUID;
  objectKey: string;
  fileName: string;
  fileType: AttendanceFileType;
  sizeBytes: number;
};

export type AttendanceRepository = {
  listScans(actorId: UUID, classId: UUID): Promise<AttendanceScan[]>;
  createScan(actorId: UUID, input: PreparedAttendanceScan): Promise<AttendanceScan>;
  findScan(actorId: UUID, classId: UUID, scanId: UUID): Promise<AttendanceScan | null>;
  getLecturerAttendance(actorId: UUID, classId: UUID): Promise<LecturerAttendance>;
  saveLecturerAttendance(
    actorId: UUID,
    classId: UUID,
    entries: LecturerAttendanceEntry[],
  ): Promise<SavedAttendanceCount>;
};

export type AttendanceObjectStore = {
  put(key: string, file: File, contentSha256: string): Promise<void>;
  open(key: string): Promise<ReadableStream<Uint8Array>>;
  delete(key: string): Promise<void>;
};

export type AttendanceService = {
  listScans(actor: Administrator, classId: UUID): Promise<Result<AttendanceScan[]>>;
  uploadScan(actor: Administrator, classId: UUID, file: File): Promise<Result<AttendanceScan>>;
  openScan(actor: Administrator, classId: UUID, scanId: UUID): Promise<Result<AttendanceScanFile>>;
  getLecturerAttendance(actor: Administrator, classId: UUID): Promise<Result<LecturerAttendance>>;
  saveLecturerAttendance(
    actor: Administrator,
    classId: UUID,
    entries: LecturerAttendanceEntry[],
  ): Promise<Result<SavedAttendanceCount>>;
};

export type { UUID };
