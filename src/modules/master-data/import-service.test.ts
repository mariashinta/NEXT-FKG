import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { createMasterDataService } from "./service";
import { MemoryMasterDataRepository } from "./memory-repository";
import { createStudentImportService } from "./student-import-service";
import type { StudentImportCandidate } from "./student-import-repository";

describe("master data import service", () => {
  it("AC-MD-005.02 imports a valid student row and reports the outcome", async () => {
    let importedRows: StudentImportCandidate[] = [];

    const studentImporter = createStudentImportService({
      importStudents: async (_actorId, rows) => {
        importedRows = rows;

        return { inserted: rows.length, issues: [] };
      },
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
});
