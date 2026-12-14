import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AttendanceObjectStore } from "@/modules/attendance";
import { createAttendanceService } from "@/modules/attendance";
import { PostgresAttendanceRepository } from "@/modules/attendance/server";
import type { Administrator } from "@/modules/identity";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kehadiranDosen, kehadiranDosenScan } from "@/server/db/attendance-schema";
import { dosen, kelasDosen, nilaiStatus } from "@/server/db/schema";
import { gradesDataService } from "@/server/grades";
import { createClassesRosterFixture, removeClassesRosterFixture } from "./classes-roster-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

const lecturerIds = [randomUUID(), randomUUID()];

function deferred() {
  let resolve: () => void = () => undefined;

  const promise = new Promise<void>((resolver) => {
    resolve = resolver;
  });

  return { promise, resolve };
}

let administrator: Administrator;

function memoryStore(): AttendanceObjectStore {
  const objects = new Map<string, File>();

  return {
    async put(key, file) {
      objects.set(key, file);
    },
    async open(key) {
      const file = objects.get(key);

      if (!file) throw new Error("missing object");

      return file.stream();
    },
    async delete(key) {
      objects.delete(key);
    },
  };
}

function pdf(name = "scan.pdf"): File {
  return new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], name, {
    type: "application/pdf",
  });
}

async function seedLecturers(classId: string): Promise<void> {
  await withIdentityRlsContext(administrator.id, async (transaction) => {
    for (const [index, lecturerId] of lecturerIds.entries()) {
      await transaction.insert(dosen).values({
        id: lecturerId,
        nip: `1999${index}${randomUUID().slice(0, 8)}`,
        nama: `Dosen Kehadiran ${index + 1}`,
        departemen: "Konservasi Gigi",
        isActive: true,
      });
    }

    await transaction.insert(kelasDosen).values([
      { kelasId: classId, dosenId: lecturerIds[0]!, peran: "pjmk" },
      { kelasId: classId, dosenId: lecturerIds[0]!, peran: "pengampu" },
      { kelasId: classId, dosenId: lecturerIds[1]!, peran: "pengampu" },
    ]);
  });
}

describe("grade status and lecturer attendance persistence", () => {
  beforeAll(async () => {
    administrator = {
      id: await createQaAdministratorId(),
      fullName: "Administrator QA",
      role: "admin",
    };
  });

  afterAll(async () => closeDatabase());

  it("AC-UI-001.13 stores grade status per student and attendance per class", async () => {
    const fixture = await createClassesRosterFixture(administrator);
    const studentIds = [fixture.eligibleStudents[0].id, fixture.eligibleStudents[1].id] as const;
    const repository = new PostgresAttendanceRepository();
    const service = createAttendanceService(repository, memoryStore());

    try {
      const added = await classesDataService.addStudents(administrator, fixture.classId, [
        ...studentIds,
      ]);

      expect(added.ok).toBe(true);
      await seedLecturers(fixture.classId);

      const firstStatus = await gradesDataService.saveGradeStatus(administrator, fixture.classId, {
        studentId: studentIds[0],
        status: "sementara",
      });

      const secondStatus = await gradesDataService.saveGradeStatus(administrator, fixture.classId, {
        studentId: studentIds[1],
        status: "final",
      });

      expect(firstStatus.ok).toBe(true);
      expect(secondStatus.ok).toBe(true);

      const sheet = await gradesDataService.getGradeSheet(administrator, fixture.classId);

      if (!sheet.ok) throw new Error("expected a grade sheet");

      expect(sheet.data.rows.map((row) => row.statusNilai)).toEqual(["sementara", "final"]);

      const uploaded = await service.uploadScan(administrator, fixture.classId, pdf());

      if (!uploaded.ok) throw new Error("expected a scan");

      const scans = await service.listScans(administrator, fixture.classId);

      expect(scans).toMatchObject({ ok: true, data: [{ fileName: "scan.pdf" }] });

      const preview = await service.openScan(administrator, fixture.classId, uploaded.data.id);

      expect(preview.ok).toBe(true);

      const totals = await service.getLecturerAttendance(administrator, fixture.classId);

      if (!totals.ok) throw new Error("expected lecturer attendance");

      expect(totals.data.rows.map((row) => row.roles)).toEqual([
        ["PJMK", "Pengampu"],
        ["Pengampu"],
      ]);

      expect(
        await service.saveLecturerAttendance(administrator, fixture.classId, [
          { lecturerId: lecturerIds[0]!, total: 0 },
          { lecturerId: lecturerIds[1]!, total: 17 },
        ]),
      ).toMatchObject({ ok: true, data: { savedCount: 2 } });

      const savedTotals = await service.getLecturerAttendance(administrator, fixture.classId);

      if (!savedTotals.ok) throw new Error("expected lecturer attendance");

      expect(savedTotals.data.rows.map((row) => row.total)).toEqual([0, 17]);

      expect(
        await service.saveLecturerAttendance(administrator, fixture.classId, [
          { lecturerId: randomUUID(), total: 3 },
        ]),
      ).toMatchObject({ ok: false, error: { code: "INVALID_LECTURER" } });

      const membershipLocked = deferred();
      const releaseMembership = deferred();

      const deactivation = withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          SELECT 1 FROM academic.kelas_mahasiswa
          WHERE kelas_id = ${fixture.classId}::uuid AND mahasiswa_id = ${studentIds[0]}::uuid
          FOR UPDATE
        `);
        membershipLocked.resolve();
        await releaseMembership.promise;
        await transaction.execute(sql`
          UPDATE academic.kelas_mahasiswa SET is_active = false
          WHERE kelas_id = ${fixture.classId}::uuid AND mahasiswa_id = ${studentIds[0]}::uuid
        `);
      });

      await membershipLocked.promise;

      const statusSave = gradesDataService.saveGradeStatus(administrator, fixture.classId, {
        studentId: studentIds[0],
        status: "final",
      });

      await new Promise((resolve) => setTimeout(resolve, 50));
      releaseMembership.resolve();
      await deactivation;

      expect(await statusSave).toMatchObject({
        ok: false,
        error: { code: "INVALID_STUDENT" },
      });

      const classLocked = deferred();
      const releaseClass = deferred();

      const assignmentRemoval = withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          SELECT id FROM academic.kelas WHERE id = ${fixture.classId}::uuid FOR UPDATE
        `);
        classLocked.resolve();
        await releaseClass.promise;
        await transaction.execute(sql`
          DELETE FROM academic.kelas_dosen
          WHERE kelas_id = ${fixture.classId}::uuid AND dosen_id = ${lecturerIds[0]}::uuid
        `);
      });

      await classLocked.promise;

      const totalSave = service.saveLecturerAttendance(administrator, fixture.classId, [
        { lecturerId: lecturerIds[0]!, total: 4 },
      ]);

      await new Promise((resolve) => setTimeout(resolve, 50));
      releaseClass.resolve();
      await assignmentRemoval;

      expect(await totalSave).toMatchObject({
        ok: false,
        error: { code: "INVALID_LECTURER" },
      });

      const scanIds = {
        microLate: "00000000-0000-4000-8000-000000000001",
        microEarly: "ffffffff-ffff-4fff-8fff-ffffffffffff",
        tieLow: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tieHigh: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      };

      await withIdentityRlsContext(administrator.id, async (transaction) => {
        for (const [name, id, createdAt] of [
          ["micro-late", scanIds.microLate, "2026-12-14T00:00:00.000900Z"],
          ["micro-early", scanIds.microEarly, "2026-12-14T00:00:00.000100Z"],
          ["tie-low", scanIds.tieLow, "2026-12-14T00:00:00.000500Z"],
          ["tie-high", scanIds.tieHigh, "2026-12-14T00:00:00.000500Z"],
        ] as const) {
          await transaction.execute(sql`
            INSERT INTO academic.kehadiran_dosen_scan (
              id, kelas_id, object_key, file_name, file_size, file_type, created_at
            )
            VALUES (
              ${id}::uuid, ${fixture.classId}::uuid,
              ${`attendance/${fixture.classId}/${id}`}, ${`${name}.pdf`},
              10, 'application/pdf', ${createdAt}::timestamptz
            )
          `);
        }
      });

      const ordered = await service.listScans(administrator, fixture.classId);

      if (!ordered.ok) throw new Error("expected ordered scans");

      const microOrder = ordered.data.filter((scan) =>
        ["micro-late.pdf", "micro-early.pdf", "tie-low.pdf", "tie-high.pdf"].includes(
          scan.fileName,
        ),
      );

      expect(microOrder.map((scan) => scan.fileName)).toEqual([
        "micro-late.pdf",
        "tie-high.pdf",
        "tie-low.pdf",
        "micro-early.pdf",
      ]);
      expect(microOrder[0]?.createdAt).toBe("2026-12-14T00:00:00.000900Z");
    } finally {
      await withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.delete(kehadiranDosen).where(eq(kehadiranDosen.kelasId, fixture.classId));
        await transaction
          .delete(kehadiranDosenScan)
          .where(eq(kehadiranDosenScan.kelasId, fixture.classId));
        await transaction.delete(nilaiStatus).where(eq(nilaiStatus.kelasId, fixture.classId));
        await transaction
          .delete(kelasDosen)
          .where(
            and(eq(kelasDosen.kelasId, fixture.classId), inArray(kelasDosen.dosenId, lecturerIds)),
          );
        await transaction.delete(dosen).where(inArray(dosen.id, lecturerIds));
      });

      await removeClassesRosterFixture(administrator, fixture);
    }
  });
});
