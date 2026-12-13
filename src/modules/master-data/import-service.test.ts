import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { createMasterDataService } from "./service";
import { MemoryMasterDataRepository } from "./memory-repository";
import { createLecturerImportService } from "./lecturer-import-service";
import { createStudentImportService } from "./student-import-service";
import type { StudentImportCandidate } from "./student-import-repository";
import type { ParsedLecturerImportRow } from "./types";

describe("master data import service", () => {
  it("AC-MD-005.02 imports a valid student row and reports the outcome", async () => {
    let importedRows: StudentImportCandidate[] = [];

    const studentImporter = createStudentImportService({
      importStudents: async (_actorId, rows) => {
        importedRows = rows;

        return { inserted: rows.length, issues: [] };
      },
      previewStudents: async () => ({ duplicates: [], failures: [] }),
    });

    const service = createMasterDataService(new MemoryMasterDataRepository(), studentImporter);

    const file = new File(
      ["nim,nama,kode_prodi,angkatan\n042111001,Sarah,PPDGS-KON,2026"],
      "students.csv",
    );

    const result = await service.importMasterRows(scaffoldAdministrator, "student", file);

    expect(result).toMatchObject({
      ok: true,
      data: { inserted: 1, failed: 0, issues: [] },
    });
    expect(importedRows).toMatchObject([
      {
        row: 2,
        nim: "042111001",
        name: "Sarah",
        programCode: "PPDGS-KON",
        cohortYear: 2026,
        status: "aktif",
        email: null,
        phone: null,
      },
    ]);
  });

  it("AC-MD-005.05 imports valid rows and reports invalid rows in a mixed file", async () => {
    let importedRows: StudentImportCandidate[] = [];

    const studentImporter = createStudentImportService({
      importStudents: async (_actorId, rows) => {
        importedRows = rows;

        return { inserted: rows.length, issues: [] };
      },
      previewStudents: async () => ({ duplicates: [], failures: [] }),
    });

    const service = createMasterDataService(new MemoryMasterDataRepository(), studentImporter);

    const file = new File(
      [
        "nim,nama,kode_prodi,angkatan,status,email,no_telepon\n" +
          "042111001,Sarah,PPDGS-KON,2026,,,,\n" +
          "bad, A,PPDGS-KON,1999,unknown,not-an-email,123456789012345678901234567890",
      ],
      "students.csv",
    );

    const result = await service.importMasterRows(scaffoldAdministrator, "student", file);

    expect(result).toMatchObject({
      ok: true,
      data: {
        inserted: 1,
        failed: 1,
        issues: expect.arrayContaining([
          expect.objectContaining({ row: 3, field: "nim" }),
          expect.objectContaining({ row: 3, field: "nama" }),
          expect.objectContaining({ row: 3, field: "angkatan" }),
          expect.objectContaining({ row: 3, field: "status" }),
          expect.objectContaining({ row: 3, field: "email" }),
          expect.objectContaining({ row: 3, field: "no_telepon" }),
        ]),
      },
    });
    expect(importedRows).toHaveLength(1);
    expect(importedRows[0]?.row).toBe(2);
  });

  it("AC-MD-007.02 imports valid lecturer rows and reports the outcome", async () => {
    let importedRows: ParsedLecturerImportRow[] = [];

    const lecturerImporter = {
      importRows: async (_actor: Administrator, rows: ParsedLecturerImportRow[]) => {
        importedRows = rows;

        return { ok: true as const, data: { inserted: rows.length, failed: 0, issues: [] } };
      },
      previewRows: async () => ({
        ok: true as const,
        data: { valid: 0, skipped: 0, invalid: 0, rows: [] },
      }),
    };

    const service = createMasterDataService(
      new MemoryMasterDataRepository(),
      undefined,
      lecturerImporter,
    );

    const file = new File(
      ["nip,nama,departemen\n197805122003121002,Prof. Dr. Ahmad Fauzi,Konservasi Gigi"],
      "lecturers.csv",
    );

    const result = await service.importMasterRows(scaffoldAdministrator, "lecturer", file);

    expect(result).toMatchObject({
      ok: true,
      data: { inserted: 1, failed: 0, issues: [] },
    });
    expect(importedRows).toEqual([
      {
        row: 2,
        nip: "197805122003121002",
        name: "Prof. Dr. Ahmad Fauzi",
        department: "Konservasi Gigi",
      },
    ]);
  });

  it("AC-MD-005.04 rejects malformed student imports before repository processing", async () => {
    const service = createMasterDataService(new MemoryMasterDataRepository());
    const file = new File(["nim,nama,kode_prodi\n042111001,Sarah,PPDGS-KON"], "students.csv");
    const result = await service.importMasterRows(scaffoldAdministrator, "student", file);

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("AC-MD-007.04 rejects corrupted lecturer imports before repository processing", async () => {
    const service = createMasterDataService(new MemoryMasterDataRepository());
    const file = new File(["not an XLSX workbook"], "lecturers.xlsx");
    const result = await service.importMasterRows(scaffoldAdministrator, "lecturer", file);

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("AC-MD-007.04 rejects lecturer imports with missing headers before storage", async () => {
    let processed = false;

    const lecturerImporter = {
      importRows: async () => {
        processed = true;

        return { ok: true as const, data: { inserted: 1, failed: 0, issues: [] } };
      },
      previewRows: async () => ({
        ok: true as const,
        data: { valid: 0, skipped: 0, invalid: 0, rows: [] },
      }),
    };

    const service = createMasterDataService(
      new MemoryMasterDataRepository(),
      undefined,
      lecturerImporter,
    );

    const file = new File(["nip,nama\n197805122003121002,Ahmad Fauzi"], "lecturers.csv");

    const result = await service.importMasterRows(scaffoldAdministrator, "lecturer", file);

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Kolom wajib tidak lengkap atau berulang.",
      },
    });
    expect(processed).toBe(false);
  });

  it("AC-UI-001.07 previews a student file without importing rows", async () => {
    let imported = false;

    const studentImporter = createStudentImportService({
      importStudents: async () => {
        imported = true;

        return { inserted: 1, issues: [] };
      },
      previewStudents: async (_actorId, rows) => ({
        duplicates: [{ row: rows[0]?.row ?? 2, field: "nim", message: "NIM sudah terdaftar." }],
        failures: [],
      }),
    });

    const service = createMasterDataService(new MemoryMasterDataRepository(), studentImporter);

    const file = new File(
      [
        "nim,nama,kode_prodi,angkatan\n" +
          "042111001,Sarah,PPDGS-KON,2026\n" +
          "bad,A,PPDGS-KON,1999",
      ],
      "students.csv",
    );

    const result = await service.previewMasterRows(scaffoldAdministrator, "student", file);

    expect(result).toMatchObject({
      ok: true,
      data: {
        valid: 0,
        skipped: 1,
        invalid: 1,
        rows: [
          {
            row: 2,
            identifier: "042111001",
            name: "Sarah",
            outcome: "skipped",
            reason: "NIM sudah terdaftar.",
          },
          { row: 3, identifier: "bad", name: "A", outcome: "failed" },
        ],
      },
    });
    expect(imported).toBe(false);
  });

  it("AC-UI-001.07 previews a lecturer file with its NIP identifiers", async () => {
    let imported = false;

    const lecturerImporter = createLecturerImportService({
      importLecturers: async () => {
        imported = true;

        return { inserted: 1, issues: [] };
      },
      previewLecturers: async () => ({ duplicates: [], failures: [] }),
    });

    const service = createMasterDataService(
      new MemoryMasterDataRepository(),
      undefined,
      lecturerImporter,
    );

    const file = new File(
      ["nip,nama,departemen\n197805122003121002,Ahmad Fauzi,Konservasi Gigi"],
      "lecturers.csv",
    );

    const result = await service.previewMasterRows(scaffoldAdministrator, "lecturer", file);

    expect(result).toMatchObject({
      ok: true,
      data: {
        valid: 1,
        skipped: 0,
        invalid: 0,
        rows: [
          {
            row: 2,
            identifier: "197805122003121002",
            name: "Ahmad Fauzi",
            department: "Konservasi Gigi",
            outcome: "valid",
          },
        ],
      },
    });
    expect(imported).toBe(false);
  });
});
