import { describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { MemoryAttendanceRepository } from "./memory-repository";
import { AttendanceRepositoryError } from "./repository";
import { createAttendanceService } from "./service";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const otherClassId = "cdd15fab-903c-4a44-9d90-bef74919953d";
const pjmkId = "11111111-1111-4111-8111-111111111111";
const pengampuId = "22222222-2222-4222-8222-222222222222";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function pdfFile(name = "daftar-hadir.pdf", size = 32): File {
  const bytes = new Uint8Array(Math.max(size, 5));
  bytes.set([0x25, 0x50, 0x44, 0x46, 0x2d]);

  return new File([bytes], name, { type: "application/pdf" });
}

function memory() {
  return new MemoryAttendanceRepository({
    classes: [classId, otherClassId],
    lecturers: [
      {
        classId,
        lecturerId: pjmkId,
        name: "drg. R. Aditya, Sp.KG",
        nip: "197808122003121002",
        roles: ["PJMK", "Pengampu"],
      },
      {
        classId,
        lecturerId: pengampuId,
        name: "drg. Siti Rahma, M.Kes",
        nip: "198204152008122001",
        roles: ["Pengampu"],
      },
      {
        classId: otherClassId,
        lecturerId: pengampuId,
        name: "drg. Siti Rahma, M.Kes",
        nip: "198204152008122001",
        roles: ["PJMK"],
      },
    ],
  });
}

function lostCommitRepository(): MemoryAttendanceRepository {
  const base = new MemoryAttendanceRepository({ classes: [classId] });

  base.createScan = async (actorId, input) => {
    await MemoryAttendanceRepository.prototype.createScan.call(base, actorId, input);

    throw new AttendanceRepositoryError("INTERNAL_ERROR");
  };

  return base;
}

describe("attendance service", () => {
  it("AC-UI-001.13 stores valid scans in one class history that reloads", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    const first = await service.uploadScan(admin, classId, pdfFile("scan-1.pdf"));
    const second = await service.uploadScan(admin, classId, pdfFile("scan-2.pdf"));

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    const reloaded = await service.listScans(admin, classId);

    if (!reloaded.ok) throw new Error("expected scans");

    expect(reloaded.data.map((scan) => scan.fileName)).toEqual(["scan-2.pdf", "scan-1.pdf"]);
    expect(await service.listScans(admin, otherClassId)).toMatchObject({ ok: true, data: [] });
  });

  it("AC-UI-001.13 accepts PDF, JPG, JPEG, and PNG content", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0x01])], "scan.jpg", {
      type: "image/jpeg",
    });

    const png = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      "scan.png",
      { type: "image/png" },
    );

    expect((await service.uploadScan(admin, classId, pdfFile())).ok).toBe(true);
    expect((await service.uploadScan(admin, classId, jpeg)).ok).toBe(true);
    expect((await service.uploadScan(admin, classId, png)).ok).toBe(true);
  });

  it("AC-UI-001.13 refuses an unsupported format and a file above 5 MB", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    const text = new File(["hello"], "scan.txt", { type: "text/plain" });

    const oversized = new File([new Uint8Array(5_242_881)], "big.pdf", {
      type: "application/pdf",
    });

    expect(await service.uploadScan(admin, classId, text)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    expect(await service.uploadScan(admin, classId, oversized)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("AC-UI-001.13 keeps the scan object when the metadata commit response is lost", async () => {
    const repository = lostCommitRepository();
    const service = createAttendanceService(repository, repository);

    const upload = await service.uploadScan(admin, classId, pdfFile("committed.pdf"));

    expect(upload).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });

    const scans = await service.listScans(admin, classId);

    if (!scans.ok) throw new Error("expected a visible scan row");

    expect(scans.data.map((scan) => scan.fileName)).toEqual(["committed.pdf"]);

    const preview = await service.openScan(admin, classId, scans.data[0]!.id);

    expect(preview.ok).toBe(true);
  });

  it("AC-UI-001.13 opens the selected scan with its private stream and metadata", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    const uploaded = await service.uploadScan(admin, classId, pdfFile("form.pdf"));

    if (!uploaded.ok) throw new Error("expected an upload");

    const preview = await service.openScan(admin, classId, uploaded.data.id);

    if (!preview.ok) throw new Error("expected a preview");

    expect(preview.data.fileName).toBe("form.pdf");
    expect(preview.data.contentType).toBe("application/pdf");
    expect(preview.data.size).toBe(uploaded.data.fileSize);
    expect(preview.data.stream).toBeInstanceOf(ReadableStream);
    expect(await service.openScan(admin, otherClassId, uploaded.data.id)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("AC-UI-001.13 merges PJMK and Pengampu roles into one row per lecturer", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    const result = await service.getLecturerAttendance(admin, classId);

    if (!result.ok) throw new Error("expected attendance");

    expect(result.data.rows).toEqual([
      {
        lecturerId: pjmkId,
        name: "drg. R. Aditya, Sp.KG",
        nip: "197808122003121002",
        roles: ["PJMK", "Pengampu"],
        total: null,
      },
      {
        lecturerId: pengampuId,
        name: "drg. Siti Rahma, M.Kes",
        nip: "198204152008122001",
        roles: ["Pengampu"],
        total: null,
      },
    ]);
  });

  it("AC-UI-001.13 saves totals before any scan exists, including 0 and 17, and leaves blank as null", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    const saved = await service.saveLecturerAttendance(admin, classId, [
      { lecturerId: pjmkId, total: 0 },
      { lecturerId: pengampuId, total: 17 },
    ]);

    expect(saved).toMatchObject({ ok: true, data: { savedCount: 2 } });

    const withTotals = await service.getLecturerAttendance(admin, classId);

    if (!withTotals.ok) throw new Error("expected attendance");

    expect(withTotals.data.rows.map((row) => row.total)).toEqual([0, 17]);

    await service.saveLecturerAttendance(admin, classId, [{ lecturerId: pengampuId, total: null }]);

    const withBlank = await service.getLecturerAttendance(admin, classId);

    if (!withBlank.ok) throw new Error("expected attendance");

    expect(withBlank.data.rows.map((row) => row.total)).toEqual([0, null]);
  });

  it("AC-UI-001.13 rejects negative and fractional totals", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    expect(
      await service.saveLecturerAttendance(admin, classId, [{ lecturerId: pjmkId, total: -1 }]),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(
      await service.saveLecturerAttendance(admin, classId, [{ lecturerId: pjmkId, total: 2.5 }]),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(
      await service.saveLecturerAttendance(admin, classId, [
        { lecturerId: pjmkId, total: 2_147_483_648 },
      ]),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("AC-UI-001.13 refuses a lecturer outside the class", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    expect(
      await service.saveLecturerAttendance(admin, classId, [
        { lecturerId: "99999999-9999-4999-8999-999999999999", total: 4 },
      ]),
    ).toMatchObject({ ok: false, error: { code: "INVALID_LECTURER" } });
  });

  it("AC-UI-001.13 keeps the recap and history of each class separate", async () => {
    const repository = memory();
    const service = createAttendanceService(repository, repository);

    await service.uploadScan(admin, classId, pdfFile("class-a.pdf"));
    await service.saveLecturerAttendance(admin, classId, [{ lecturerId: pjmkId, total: 12 }]);

    const otherClass = await service.getLecturerAttendance(admin, otherClassId);
    const otherScans = await service.listScans(admin, otherClassId);

    if (!otherClass.ok || !otherScans.ok) throw new Error("expected other class data");

    expect(otherClass.data.rows).toHaveLength(1);
    expect(otherClass.data.rows[0]?.total).toBeNull();
    expect(otherScans.data).toEqual([]);
  });
});
