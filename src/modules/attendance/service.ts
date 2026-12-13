import { validateArchiveUploadFile } from "@/modules/archive";
import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { z } from "zod";
import { AttendanceRepositoryError } from "./repository";
import type { AttendanceObjectStore, AttendanceRepository } from "./repository";
import {
  attendanceClassTargetSchema,
  attendanceEntriesSchema,
  attendanceScanSchema,
  attendanceScanTargetSchema,
  lecturerAttendanceSchema,
  savedAttendanceCountSchema,
} from "./schemas";
import type {
  AttendanceScan,
  AttendanceScanFile,
  AttendanceService,
  LecturerAttendance,
  LecturerAttendanceEntry,
  SavedAttendanceCount,
  UUID,
} from "./types";

const repositoryErrorMessages: Record<AttendanceRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas atau scan tidak ditemukan.",
  INVALID_LECTURER: "Dosen tidak terdaftar pada kelas ini.",
  STORAGE_UNAVAILABLE: "Penyimpanan scan belum tersedia. Coba lagi.",
  INTERNAL_ERROR: "Kehadiran dosen belum dapat diproses. Coba lagi.",
};

function invalidInput<T>(error: z.ZodError, message: string): Result<T> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
      issues: error.issues.map((issue) => ({
        field: issue.path.map(String).join(".") || "input",
        message: issue.message,
      })),
    },
  };
}

function mapAttendanceRepositoryError<T>(cause: unknown): Result<T> {
  const code = cause instanceof AttendanceRepositoryError ? cause.code : "INTERNAL_ERROR";

  return failure(code, repositoryErrorMessages[code]);
}

function attendanceObjectKey(classId: UUID, scanId: UUID): string {
  return `attendance/${classId.toLowerCase()}/${scanId.toLowerCase()}`;
}

export function createAttendanceService(
  repository: AttendanceRepository,
  store: AttendanceObjectStore,
): AttendanceService {
  return {
    async listScans(actor: Administrator, classId: UUID): Promise<Result<AttendanceScan[]>> {
      const parsed = attendanceClassTargetSchema.safeParse({ classId });

      if (!parsed.success) return invalidInput(parsed.error, "Identitas kelas tidak sah.");

      try {
        const scans = await repository.listScans(actor.id, parsed.data.classId);

        return success(attendanceScanSchema.array().parse(scans));
      } catch (error) {
        return mapAttendanceRepositoryError(error);
      }
    },

    async uploadScan(
      actor: Administrator,
      classId: UUID,
      file: File,
    ): Promise<Result<AttendanceScan>> {
      const parsed = attendanceClassTargetSchema.safeParse({ classId });

      if (!parsed.success) return invalidInput(parsed.error, "Identitas kelas tidak sah.");

      if (!(file instanceof File)) {
        return failure("VALIDATION_ERROR", "Berkas scan wajib dipilih.");
      }

      const validation = await validateArchiveUploadFile(file);

      if (!validation.ok) {
        return {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: validation.message,
            issues: [{ field: validation.field, message: validation.message }],
          },
        };
      }

      const scanId = crypto.randomUUID();
      const objectKey = attendanceObjectKey(parsed.data.classId, scanId);

      try {
        await store.put(objectKey, validation.data.file, validation.data.contentSha256);
      } catch {
        return failure("STORAGE_UNAVAILABLE", repositoryErrorMessages.STORAGE_UNAVAILABLE);
      }

      try {
        const scan = await repository.createScan(actor.id, {
          id: scanId,
          classId: parsed.data.classId,
          objectKey,
          fileName: validation.data.fileName,
          fileType: validation.data.fileType,
          sizeBytes: validation.data.sizeBytes,
        });

        return success(attendanceScanSchema.parse(scan));
      } catch (error) {
        if (error instanceof AttendanceRepositoryError && error.code === "NOT_FOUND") {
          await store.delete(objectKey).catch(() => undefined);
        }

        return mapAttendanceRepositoryError(error);
      }
    },

    async openScan(
      actor: Administrator,
      classId: UUID,
      scanId: UUID,
    ): Promise<Result<AttendanceScanFile>> {
      const parsed = attendanceScanTargetSchema.safeParse({ classId, scanId });

      if (!parsed.success) return invalidInput(parsed.error, "Identitas scan tidak sah.");

      try {
        const scan = await repository.findScan(actor.id, parsed.data.classId, parsed.data.scanId);

        if (!scan) return failure("NOT_FOUND", repositoryErrorMessages.NOT_FOUND);

        const stream = await store.open(`attendance/${scan.classId}/${scan.id}`);

        return success({
          stream,
          size: scan.fileSize,
          contentType: scan.fileType,
          fileName: scan.fileName,
        });
      } catch (error) {
        if (error instanceof AttendanceRepositoryError) return mapAttendanceRepositoryError(error);

        return failure("STORAGE_UNAVAILABLE", repositoryErrorMessages.STORAGE_UNAVAILABLE);
      }
    },

    async getLecturerAttendance(
      actor: Administrator,
      classId: UUID,
    ): Promise<Result<LecturerAttendance>> {
      const parsed = attendanceClassTargetSchema.safeParse({ classId });

      if (!parsed.success) return invalidInput(parsed.error, "Identitas kelas tidak sah.");

      try {
        const attendance = await repository.getLecturerAttendance(actor.id, parsed.data.classId);

        return success(lecturerAttendanceSchema.parse(attendance));
      } catch (error) {
        return mapAttendanceRepositoryError(error);
      }
    },

    async saveLecturerAttendance(
      actor: Administrator,
      classId: UUID,
      entries: LecturerAttendanceEntry[],
    ): Promise<Result<SavedAttendanceCount>> {
      const parsedClass = attendanceClassTargetSchema.safeParse({ classId });

      if (!parsedClass.success) {
        return invalidInput<SavedAttendanceCount>(parsedClass.error, "Identitas kelas tidak sah.");
      }

      const parsedEntries = attendanceEntriesSchema.safeParse({ entries });

      if (!parsedEntries.success) {
        return invalidInput<SavedAttendanceCount>(
          parsedEntries.error,
          "Jumlah hadir harus bilangan bulat mulai dari 0.",
        );
      }

      try {
        const saved = await repository.saveLecturerAttendance(
          actor.id,
          parsedClass.data.classId,
          parsedEntries.data.entries,
        );

        return success(savedAttendanceCountSchema.parse(saved));
      } catch (error) {
        return mapAttendanceRepositoryError(error);
      }
    },
  };
}
