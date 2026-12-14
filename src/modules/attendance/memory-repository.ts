import { AttendanceRepositoryError } from "./repository";
import type { AttendanceScan, LecturerAttendanceEntry, SavedAttendanceCount, UUID } from "./types";

type MemoryLecturer = {
  classId: UUID;
  lecturerId: UUID;
  name: string;
  nip: string;
  roles: ("PJMK" | "Pengampu")[];
};

type MemoryAttendanceSeed = {
  classes?: UUID[];
  lecturers?: MemoryLecturer[];
  scans?: AttendanceScan[];
  totals?: { classId: UUID; lecturerId: UUID; total: number | null }[];
};

export class MemoryAttendanceRepository {
  private readonly classes: UUID[];
  private readonly lecturers: MemoryLecturer[];
  private scans: AttendanceScan[];
  private totals: { classId: UUID; lecturerId: UUID; total: number | null }[];
  private readonly objects = new Map<string, File>();
  private clock = 0;

  constructor(seed: MemoryAttendanceSeed = {}) {
    this.classes = seed.classes ?? [];
    this.lecturers = seed.lecturers ?? [];
    this.scans = [...(seed.scans ?? [])];
    this.totals = [...(seed.totals ?? [])];
  }

  private requireClass(classId: UUID): void {
    if (!this.classes.includes(classId)) throw new AttendanceRepositoryError("NOT_FOUND");
  }

  async listScans(_actorId: UUID, classId: UUID): Promise<AttendanceScan[]> {
    this.requireClass(classId);

    return this.scans
      .filter((scan) => scan.classId === classId)
      .sort(
        (left, right) =>
          right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id),
      );
  }

  async createScan(
    _actorId: UUID,
    input: {
      id: UUID;
      classId: UUID;
      objectKey: string;
      fileName: string;
      fileType: AttendanceScan["fileType"];
      sizeBytes: number;
    },
  ): Promise<AttendanceScan> {
    this.requireClass(input.classId);

    const scan: AttendanceScan = {
      id: input.id,
      classId: input.classId,
      fileName: input.fileName,
      fileSize: input.sizeBytes,
      fileType: input.fileType,
      uploadedBy: null,
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, this.clock)).toISOString(),
    };

    this.clock += 1;

    this.scans = [...this.scans, scan];

    return scan;
  }

  async findScan(_actorId: UUID, classId: UUID, scanId: UUID): Promise<AttendanceScan | null> {
    this.requireClass(classId);

    return this.scans.find((scan) => scan.classId === classId && scan.id === scanId) ?? null;
  }

  async getLecturerAttendance(_actorId: UUID, classId: UUID) {
    this.requireClass(classId);

    return {
      classId,
      rows: this.lecturers
        .filter((lecturer) => lecturer.classId === classId)
        .map((lecturer) => ({
          lecturerId: lecturer.lecturerId,
          name: lecturer.name,
          nip: lecturer.nip,
          roles: lecturer.roles,
          total:
            this.totals.find(
              (record) => record.classId === classId && record.lecturerId === lecturer.lecturerId,
            )?.total ?? null,
        })),
    };
  }

  async saveLecturerAttendance(
    _actorId: UUID,
    classId: UUID,
    entries: LecturerAttendanceEntry[],
  ): Promise<SavedAttendanceCount> {
    this.requireClass(classId);

    const assigned = new Set(
      this.lecturers
        .filter((lecturer) => lecturer.classId === classId)
        .map((lecturer) => lecturer.lecturerId),
    );

    if (entries.some((entry) => !assigned.has(entry.lecturerId))) {
      throw new AttendanceRepositoryError("INVALID_LECTURER");
    }

    for (const entry of entries) {
      this.totals = [
        ...this.totals.filter(
          (record) => record.classId !== classId || record.lecturerId !== entry.lecturerId,
        ),
        { classId, lecturerId: entry.lecturerId, total: entry.total },
      ];
    }

    return { savedCount: entries.length };
  }

  async put(key: string, file: File, _contentSha256: string): Promise<void> {
    this.objects.set(key, file);
  }

  async open(key: string): Promise<ReadableStream<Uint8Array>> {
    const file = this.objects.get(key);

    if (!file) throw new AttendanceRepositoryError("NOT_FOUND");

    return file.stream();
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }
}
