import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { MAX_IMPORT_SIZE_BYTES, xlsxArchiveWithinLimits } from "./import-file-limits";
import { readMasterImportFile, readMasterImportUpload } from "./import-reader";

describe("master data import reader", () => {
  it("reads student CSV rows while preserving the NIM and source row", async () => {
    const csv = 'nim,nama,kode_prodi,angkatan\n042111001,"drg. Sarah, Amanda",PPDGS-KON,2026\n';
    const result = await readMasterImportFile("student", "csv", new TextEncoder().encode(csv));

    expect(result).toMatchObject({
      ok: true,
      data: {
        kind: "student",
        rows: [
          {
            row: 2,
            nim: "042111001",
            name: "drg. Sarah, Amanda",
            programCode: "PPDGS-KON",
            cohortYear: "2026",
          },
        ],
      },
    });
  });

  it("reads formatted XLSX identifiers and keeps spreadsheet row numbers", async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Mahasiswa");
    worksheet.addRow(["nim", "nama", "kode_prodi", "angkatan"]);
    worksheet.addRow([]);
    worksheet.addRow([42111001, "drg. Sarah Amanda", "PPDGS-KON", 2026]);
    worksheet.getCell("A3").numFmt = "000000000";
    const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
    const result = await readMasterImportFile("student", "xlsx", bytes);

    expect(result).toMatchObject({
      ok: true,
      data: {
        kind: "student",
        rows: [{ row: 3, nim: "042111001", cohortYear: "2026" }],
      },
    });
  });

  it("reads lecturer CSV and XLSX rows while preserving NIP values and row numbers", async () => {
    const csv = "nip,nama,departemen\n012345678901234567,Prof. Dr. Fauzi,Konservasi Gigi\n";
    const csvResult = await readMasterImportFile("lecturer", "csv", new TextEncoder().encode(csv));
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Dosen");
    worksheet.addRow(["nip", "nama", "departemen"]);
    worksheet.addRow(["012345678901234567", "Prof. Dr. Fauzi", "Konservasi Gigi"]);

    const xlsxResult = await readMasterImportFile(
      "lecturer",
      "xlsx",
      new Uint8Array(await workbook.xlsx.writeBuffer()),
    );

    expect(csvResult).toMatchObject({
      ok: true,
      data: { kind: "lecturer", rows: [{ row: 2, nip: "012345678901234567" }] },
    });
    expect(xlsxResult).toMatchObject({
      ok: true,
      data: { kind: "lecturer", rows: [{ row: 2, nip: "012345678901234567" }] },
    });
  });

  it("AC-MD-005.04 rejects a student CSV missing a required header", async () => {
    const csv = "nim,nama,kode_prodi\n042111001,drg. Sarah Amanda,PPDGS-KON\n";
    const result = await readMasterImportFile("student", "csv", new TextEncoder().encode(csv));

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("AC-MD-007.04 rejects a lecturer CSV missing a required header", async () => {
    const csv = "nip,nama\n197805122003121002,Prof. Dr. Fauzi\n";
    const result = await readMasterImportFile("lecturer", "csv", new TextEncoder().encode(csv));

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("AC-MD-005.04 rejects a corrupted student XLSX file", async () => {
    const bytes = new TextEncoder().encode("not an XLSX workbook");
    const result = await readMasterImportFile("student", "xlsx", bytes);

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("rejects an XLSX entry whose declared size understates its compressed payload", async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Mahasiswa");
    worksheet.addRow(["nim", "nama", "kode_prodi", "angkatan"]);
    const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocdOffset = bytes.byteLength - 22;

    while (eocdOffset >= 0 && view.getUint32(eocdOffset, true) !== 0x06054b50) {
      eocdOffset -= 1;
    }

    expect(eocdOffset).toBeGreaterThanOrEqual(0);

    const firstEntryOffset = view.getUint32(eocdOffset + 16, true);
    const localHeaderOffset = view.getUint32(firstEntryOffset + 42, true);
    view.setUint32(firstEntryOffset + 24, 1, true);
    view.setUint32(localHeaderOffset + 22, 1, true);

    expect(xlsxArchiveWithinLimits(bytes)).toBe(false);
  });

  it("AC-MD-007.04 rejects a corrupted lecturer XLSX file", async () => {
    const bytes = new TextEncoder().encode("not an XLSX workbook");
    const result = await readMasterImportFile("lecturer", "xlsx", bytes);

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("AC-MD-005.04 rejects unsupported student file types", async () => {
    const file = new File(["student data"], "students.txt", { type: "text/plain" });
    const result = await readMasterImportUpload("student", file);

    expect(result).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_FILE_TYPE" } });
  });

  it("AC-MD-007.04 rejects lecturer files above the size limit", async () => {
    const file = new File([new Uint8Array(MAX_IMPORT_SIZE_BYTES + 1)], "lecturers.csv");
    const result = await readMasterImportUpload("lecturer", file);

    expect(result).toMatchObject({ ok: false, error: { code: "FILE_TOO_LARGE" } });
  });

  it("rejects student CSV files with more than 10,000 data rows", async () => {
    const header = "nim,nama,kode_prodi,angkatan";
    const rows = Array.from({ length: 10_001 }, () => "042111001,Sarah,PPDGS-KON,2026").join("\n");

    const result = await readMasterImportFile(
      "student",
      "csv",
      new TextEncoder().encode(`${header}\n${rows}`),
    );

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("rejects student CSV files with more than 64 columns", async () => {
    const extraHeaders = Array.from({ length: 61 }, (_, index) => `extra_${index + 1}`);
    const header = ["nim", "nama", "kode_prodi", "angkatan", ...extraHeaders].join(",");
    const csv = `${header}\n042111001,Sarah,PPDGS-KON,2026`;
    const result = await readMasterImportFile("student", "csv", new TextEncoder().encode(csv));

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });
});
