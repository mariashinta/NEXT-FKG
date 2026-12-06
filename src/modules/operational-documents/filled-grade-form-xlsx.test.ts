import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { LiveOperationalDocumentsRepository } from "./document-renderer";
import {
  createDhunTestServices,
  dhunClassId as classId,
  firstStudentId,
  secondStudentId,
} from "./dhun-test-fixtures";

const formulaLikeName = '=HYPERLINK("https://example.invalid")';

async function loadWorkbook(bytes: Uint8Array): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  const arrayBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(arrayBuffer).set(bytes);
  await workbook.xlsx.load(arrayBuffer);

  return workbook;
}

function worksheetText(worksheet: ExcelJS.Worksheet): string {
  const rows: string[] = [];

  for (let rowNumber = 1; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const cells: string[] = [];

    for (let column = 1; column <= worksheet.columnCount; column += 1) {
      cells.push(row.getCell(column).text);
    }

    rows.push(cells.join(" "));
  }

  return rows.join(" ");
}

describe("filled grade form XLSX renderer", () => {
  it("AC-OP-003.07 AC-OP-004.01 renders current grades, blank direct-letter numbers, and the notes field", async () => {
    const { documents } = await createDhunTestServices({
      secondStudentName: formulaLikeName,
      repository: new LiveOperationalDocumentsRepository(),
    });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "filled-grade-form" },
      "xlsx",
    );

    if (!result.ok) throw new Error(result.error.message);

    const workbook = await loadWorkbook(result.data.bytes);
    const worksheet = workbook.getWorksheet("Nilai");

    if (!worksheet) throw new Error("Filled grade form worksheet missing.");

    expect(result.data.contentType).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(result.data.fileName).toBe("NILAI_S2-MIKG-2026_Metodologi-Penelitian_Ganjil-2026.xlsx");
    expect(worksheet.pageSetup.paperSize).toBe(9);
    expect(worksheet.pageSetup.orientation).toBe("portrait");
    expect(worksheet.getRow(8).getCell(6).value).toBe("Status Kelulusan / Catatan");
    expect(worksheet.getRow(9).getCell(4).value).toBe(0);
    expect(worksheet.getRow(9).getCell(5).value).toBe("E");
    expect(worksheet.getRow(10).getCell(4).value).toBe("—");
    expect(worksheet.getRow(10).getCell(5).value).toBe("B+");
    expect(worksheet.getRow(10).getCell(6).value).toBeNull();
    expect(worksheet.getRow(10).getCell(3).value).toBe(formulaLikeName);
    expect(worksheet.getRow(10).getCell(3).type).toBe(ExcelJS.ValueType.String);

    const allText = worksheetText(worksheet);

    expect(allText).toContain("A ≥ 85 | B+ ≥ 75 | B ≥ 65 | C+ ≥ 55 | C ≥ 45 | D ≥ 35 | E < 35");
    expect(allText).toContain("Dosen PJMK,");
    expect(allText).toContain("Dosen Pengampu,");
  });

  it("AC-OP-003.07 AC-OP-004.02 re-exports the latest committed grade and retains unchanged rows", async () => {
    const { grades, documents } = await createDhunTestServices({
      repository: new LiveOperationalDocumentsRepository(),
    });

    const saved = await grades.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 3,
      edits: [{ studentId: secondStudentId, revision: 1, method: "huruf", letterGrade: "C+" }],
    });

    expect(saved).toMatchObject({ ok: true, data: { savedCount: 1 } });

    const model = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "filled-grade-form",
    });

    const download = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "filled-grade-form" },
      "xlsx",
    );

    expect(model).toMatchObject({
      ok: true,
      data: {
        students: [
          { studentId: firstStudentId, numericGrade: 0, letterGrade: "E" },
          { studentId: secondStudentId, numericGrade: null, letterGrade: "C+" },
          {
            studentId: "50000000-0000-4000-8000-000000000003",
            numericGrade: null,
            letterGrade: null,
          },
        ],
      },
    });

    if (!download.ok) throw new Error(download.error.message);

    const workbook = await loadWorkbook(download.data.bytes);
    const worksheet = workbook.getWorksheet("Nilai");

    if (!worksheet) throw new Error("Filled grade form worksheet missing.");

    expect(worksheet.getRow(9).getCell(4).value).toBe(0);
    expect(worksheet.getRow(10).getCell(4).value).toBe("—");
    expect(worksheet.getRow(10).getCell(5).value).toBe("C+");
  });
});
