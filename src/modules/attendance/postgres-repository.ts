import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { kehadiranDosen, kehadiranDosenScan } from "@/server/db/attendance-schema";
import { kelas, kelasDosen } from "@/server/db/schema";
import { z } from "zod";
import { AttendanceRepositoryError } from "./repository";
import { attendanceFileTypeSchema, attendanceRoleLabel } from "./schemas";
import type { AttendanceRepository } from "./repository";
import type {
  AttendanceScan,
  LecturerAttendance,
  LecturerAttendanceEntry,
  PreparedAttendanceScan,
  SavedAttendanceCount,
  UUID,
} from "./types";

const databaseErrorEnvelopeSchema = z
  .object({ code: z.string().optional(), cause: z.unknown().optional() })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

function toRepositoryError(cause: unknown): AttendanceRepositoryError {
  if (cause instanceof AttendanceRepositoryError) return cause;

  const state = sqlState(cause);

  if (state === "23503" || state === "P0002") {
    return new AttendanceRepositoryError("NOT_FOUND");
  }

  return new AttendanceRepositoryError("INTERNAL_ERROR");
}

const scanColumns = {
  id: kehadiranDosenScan.id,
  classId: kehadiranDosenScan.kelasId,
  fileName: kehadiranDosenScan.fileName,
  fileSize: kehadiranDosenScan.fileSize,
  fileType: kehadiranDosenScan.fileType,
  uploadedBy: kehadiranDosenScan.uploadedBy,
  createdAt: sql<string>`to_char(
    ${kehadiranDosenScan.createdAt} AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
  )`,
};

type ScanRow = {
  id: UUID;
  classId: UUID;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedBy: UUID | null;
  createdAt: string;
};

function toAttendanceScan(row: ScanRow): AttendanceScan {
  return {
    id: row.id,
    classId: row.classId,
    fileName: row.fileName,
    fileSize: row.fileSize,
    fileType: attendanceFileTypeSchema.parse(row.fileType),
    uploadedBy: row.uploadedBy,
    createdAt: row.createdAt,
  };
}

type LecturerAttendanceQueryRow = {
  lecturerId: UUID;
  name: string;
  nip: string;
  roles: string[];
  total: number | string | null;
};

async function assertClassExists(transaction: DatabaseTransaction, classId: UUID): Promise<void> {
  const [record] = await transaction
    .select({ id: kelas.id })
    .from(kelas)
    .where(eq(kelas.id, classId));

  if (!record) throw new AttendanceRepositoryError("NOT_FOUND");
}

async function lockClass(transaction: DatabaseTransaction, classId: UUID): Promise<void> {
  const [record] = await transaction
    .select({ id: kelas.id })
    .from(kelas)
    .where(eq(kelas.id, classId))
    .for("update");

  if (!record) throw new AttendanceRepositoryError("NOT_FOUND");
}

export class PostgresAttendanceRepository implements AttendanceRepository {
  async listScans(actorId: UUID, classId: UUID): Promise<AttendanceScan[]> {
    try {
      return await withIdentityRlsContext(actorId, async (transaction) => {
        await assertClassExists(transaction, classId);

        const rows = await transaction
          .select(scanColumns)
          .from(kehadiranDosenScan)
          .where(eq(kehadiranDosenScan.kelasId, classId))
          .orderBy(desc(kehadiranDosenScan.createdAt), desc(kehadiranDosenScan.id));

        return rows.map(toAttendanceScan);
      });
    } catch (cause) {
      throw toRepositoryError(cause);
    }
  }

  async createScan(actorId: UUID, input: PreparedAttendanceScan): Promise<AttendanceScan> {
    try {
      return await withIdentityRlsContext(actorId, async (transaction) => {
        const [row] = await transaction
          .insert(kehadiranDosenScan)
          .values({
            id: input.id,
            kelasId: input.classId,
            objectKey: input.objectKey,
            fileName: input.fileName,
            fileSize: input.sizeBytes,
            fileType: input.fileType,
            uploadedBy: actorId,
          })
          .returning(scanColumns);

        if (!row) throw new AttendanceRepositoryError("INTERNAL_ERROR");

        return toAttendanceScan(row);
      });
    } catch (cause) {
      throw toRepositoryError(cause);
    }
  }

  async findScan(actorId: UUID, classId: UUID, scanId: UUID): Promise<AttendanceScan | null> {
    try {
      return await withIdentityRlsContext(actorId, async (transaction) => {
        const [row] = await transaction
          .select(scanColumns)
          .from(kehadiranDosenScan)
          .where(and(eq(kehadiranDosenScan.kelasId, classId), eq(kehadiranDosenScan.id, scanId)));

        return row ? toAttendanceScan(row) : null;
      });
    } catch (cause) {
      throw toRepositoryError(cause);
    }
  }

  async getLecturerAttendance(actorId: UUID, classId: UUID): Promise<LecturerAttendance> {
    try {
      return await withIdentityRlsContext(actorId, async (transaction) => {
        await assertClassExists(transaction, classId);

        const rows = await transaction.execute<LecturerAttendanceQueryRow>(sql`
          SELECT
            lecturer.id AS "lecturerId",
            lecturer.nama AS name,
            lecturer.nip AS nip,
            array_agg(assignment.peran::text ORDER BY assignment.peran) AS roles,
            attendance.jumlah_hadir AS total
          FROM academic.kelas_dosen AS assignment
          JOIN academic.dosen AS lecturer ON lecturer.id = assignment.dosen_id
          LEFT JOIN academic.kehadiran_dosen AS attendance
            ON attendance.kelas_id = assignment.kelas_id
            AND attendance.dosen_id = assignment.dosen_id
          WHERE assignment.kelas_id = ${classId}::uuid
          GROUP BY lecturer.id, lecturer.nama, lecturer.nip, attendance.jumlah_hadir
          ORDER BY lecturer.nip ASC, lecturer.id ASC
        `);

        return {
          classId,
          rows: rows.map((row) => ({
            lecturerId: row.lecturerId,
            name: row.name,
            nip: row.nip,
            roles: row.roles.map((role) => attendanceRoleLabel(role)),
            total: row.total === null ? null : Number(row.total),
          })),
        };
      });
    } catch (cause) {
      throw toRepositoryError(cause);
    }
  }

  async saveLecturerAttendance(
    actorId: UUID,
    classId: UUID,
    entries: LecturerAttendanceEntry[],
  ): Promise<SavedAttendanceCount> {
    try {
      return await withIdentityRlsContext(actorId, async (transaction) => {
        await lockClass(transaction, classId);

        const assigned = await transaction
          .select({ lecturerId: kelasDosen.dosenId })
          .from(kelasDosen)
          .where(
            and(
              eq(kelasDosen.kelasId, classId),
              inArray(
                kelasDosen.dosenId,
                entries.map((entry) => entry.lecturerId),
              ),
            ),
          );

        const assignedIds = new Set(assigned.map((row) => row.lecturerId));

        if (entries.some((entry) => !assignedIds.has(entry.lecturerId))) {
          throw new AttendanceRepositoryError("INVALID_LECTURER");
        }

        for (const entry of entries) {
          await transaction
            .insert(kehadiranDosen)
            .values({
              kelasId: classId,
              dosenId: entry.lecturerId,
              jumlahHadir: entry.total,
              updatedBy: actorId,
            })
            .onConflictDoUpdate({
              target: [kehadiranDosen.kelasId, kehadiranDosen.dosenId],
              set: { jumlahHadir: entry.total, updatedBy: actorId, updatedAt: new Date() },
            });
        }

        return { savedCount: entries.length };
      });
    } catch (cause) {
      throw toRepositoryError(cause);
    }
  }
}
