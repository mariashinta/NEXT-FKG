import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { MemoryMasterDataRepository } from "./memory-repository";

const repository = new MemoryMasterDataRepository();

async function xlsxHeaders(
  bytes: Uint8Array,
): Promise<{ headers: string[]; firstColumnFormat: string | undefined }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(new Uint8Array(bytes).buffer);
  const worksheet = workbook.worksheets[0];
  const headerRow = worksheet.getRow(1);

  return {
    headers: Array.from(
      { length: headerRow.cellCount },
      (_, index) => headerRow.getCell(index + 1).text,
    ),
    firstColumnFormat: worksheet.getColumn(1).numFmt,
  };
}

describe("master data import templates", () => {
  it("AC-MD-005.01 provides student headers in CSV and XLSX with NIM stored as text", async () => {
    const csv = await repository.getImportTemplate("student", "csv");
    const xlsx = await repository.getImportTemplate("student", "xlsx");

    expect(csv).toMatchObject({
      fileName: "template-import-mahasiswa.csv",
      contentType: "text/csv; charset=utf-8",
    });
    expect(new TextDecoder().decode(csv.bytes)).toBe(
      "nim,nama,kode_prodi,angkatan,status,email,no_telepon\n",
    );
    expect(await xlsxHeaders(xlsx.bytes)).toEqual({
      headers: ["nim", "nama", "kode_prodi", "angkatan", "status", "email", "no_telepon"],
      firstColumnFormat: "@",
    });
  });

  it("AC-MD-007.01 provides lecturer headers in CSV and XLSX with NIP stored as text", async () => {
    const csv = await repository.getImportTemplate("lecturer", "csv");
    const xlsx = await repository.getImportTemplate("lecturer", "xlsx");

    expect(csv).toMatchObject({
      fileName: "template-import-dosen.csv",
      contentType: "text/csv; charset=utf-8",
    });
    expect(new TextDecoder().decode(csv.bytes)).toBe("nip,nama,departemen\n");
    expect(await xlsxHeaders(xlsx.bytes)).toEqual({
      headers: ["nip", "nama", "departemen"],
      firstColumnFormat: "@",
    });
  });
});
