import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  createDhunTestServices,
  dhunClassId as classId,
  firstPengampuId,
  firstStudentId,
  pjmkLecturerId,
  secondPengampuId,
  thirdStudentId,
} from "./dhun-test-fixtures";

function sheetRowsText(worksheet: ExcelJS.Worksheet): string[] {
  const lines: string[] = [];

  worksheet.eachRow((row) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];

    const joined = values
      .map((cell) => (cell === null || cell === undefined ? "" : String(cell).trim()))
      .filter((text) => text.length > 0)
      .join(" | ");

    if (joined.length > 0) lines.push(joined);
  });

  return lines;
}

function requireRowByFirstCell(
  worksheet: ExcelJS.Worksheet,
  expected: string | number,
): ExcelJS.Row {
  let matched: ExcelJS.Row | undefined;

  worksheet.eachRow((row) => {
    if (!matched && row.getCell(1).value === expected) {
      matched = row;
    }
  });

  if (!matched) throw new Error(`Row ${String(expected)} missing.`);

  return matched;
}

async function loadDhunSheet(bytes: Uint8Array): Promise<ExcelJS.Worksheet> {
  const workbook = new ExcelJS.Workbook();
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet("DHUN");

  if (!worksheet) throw new Error("DHUN worksheet missing.");

  return worksheet;
}

describe("DHUN XLSX renderer", () => {
  it("AC-OP-002.01 AC-OP-002.02 AC-KL-003.04 renders portrait DHUN XLSX with kop, examType, text NIM, zero score, em-dash, and signatures", async () => {
    const { documents } = await createDhunTestServices({
      secondStudentName: '=HYPERLINK("https://example.invalid")',
    });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhun", examType: "uts" },
      "xlsx",
    );

    if (!result.ok) throw new Error(result.error.message);

    expect(result.data.contentType).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(result.data.fileName).toBe(
      "DHUN-UTS_S2-MIKG-2026_Metodologi-Penelitian_Ganjil-2026.xlsx",
    );

    const worksheet = await loadDhunSheet(result.data.bytes);
    expect(worksheet.pageSetup.orientation).toBe("portrait");
    expect(worksheet.pageSetup.paperSize).toBe(9);
    expect(worksheet.pageSetup.printTitlesRow).toMatch(/^\d+:\d+$/);

    const text = sheetRowsText(worksheet).join("\n");
    expect(text).toContain("FAKULTAS KEDOKTERAN GIGI");
    expect(text).toContain("DAFTAR HADIR UJIAN DAN NILAI (DHUN)");
    expect(text).toContain("Ujian Tengah Semester (UTS)");
    expect(text).toContain("Semester: Ganjil 2026/2027");
    expect(text).toContain("Program Studi: Magister Ilmu Kedokteran Gigi");
    expect(text).toContain("Mata Kuliah: MIKG601 - Metodologi Penelitian");
    expect(text).toContain("Nama Kelas & Angkatan: S2 - MIKG - 2026");
    expect(text).toContain("drg. R. Aditya, Sp.KG");
    expect(text).toContain("NIP: 19800001");
    expect(text).toContain("drg. Maya Putri, Sp.KG");
    expect(text).toContain("NIP: 19800002");
    expect(text).not.toContain("Daftar Dosen Penguji");

    const headerRow = requireRowByFirstCell(worksheet, "No");
    expect(headerRow.getCell(2).value).toBe("NIM");
    expect(headerRow.getCell(3).value).toBe("Nama Mahasiswa");
    expect(headerRow.getCell(4).value).toBe("Tanda Tangan Mahasiswa (Ujian)");
    expect(headerRow.getCell(5).value).toBe("Nilai Angka");
    expect(headerRow.getCell(6).value).toBe("Nilai Huruf");
    expect(headerRow.getCell(7).value).toBe("Catatan / Keterangan");

    const firstRow = requireRowByFirstCell(worksheet, 1);
    const secondRow = requireRowByFirstCell(worksheet, 2);
    const thirdRow = requireRowByFirstCell(worksheet, 3);

    expect(firstRow.getCell(2).value).toBe("042111001");
    expect(firstRow.getCell(2).type).toBe(ExcelJS.ValueType.String);
    expect(firstRow.getCell(2).numFmt).toBe("@");
    expect(firstRow.getCell(5).value).toBe(0);
    expect(firstRow.getCell(6).value).toBe("E");

    expect(secondRow.getCell(3).value).toBe('=HYPERLINK("https://example.invalid")');
    expect(secondRow.getCell(3).type).toBe(ExcelJS.ValueType.String);
    expect(secondRow.getCell(5).value).toBe("—");
    expect(secondRow.getCell(6).value).toBe("B+");

    expect(thirdRow.getCell(5).value).toBe("—");
    expect(thirdRow.getCell(6).value).toBe("—");

    expect(text).toContain("Berita Acara Ujian");
    expect(text).toContain("Jumlah Peserta Terdaftar: 3");
    expect(text).toContain("Dosen Pengampu / Penguji,");
    expect(text).toContain("Dosen PJMK,");
  });

  it("AC-OP-002.02 AC-OP-002.03 AC-KL-003.05 handles unassigned slots, long rosters, escaped header text, and re-exports mutations", async () => {
    const { classes, grades, documents } = await createDhunTestServices({
      withAssignments: false,
      extraStudentsCount: 35,
      courseName: "Bedah Mulut & Maksilofasial",
    });

    const initial = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhun", examType: "uas" },
      "xlsx",
    );

    if (!initial.ok) throw new Error(initial.error.message);

    const worksheet = await loadDhunSheet(initial.data.bytes);
    expect(worksheet.headerFooter.oddHeader).toContain("Bedah Mulut && Maksilofasial");

    const initialText = sheetRowsText(worksheet).join("\n");
    expect(initialText).toContain("Ujian Akhir Semester (UAS)");
    expect(initialText).toContain("Dosen PJMK: Belum ditetapkan");
    expect(initialText).toContain("( .................................................. )");
    expect(initialText).toContain("NIP: ...............................................");
    expect(requireRowByFirstCell(worksheet, 38).getCell(2).value).toBe("042111038");

    await classes.updateClassInfo(scaffoldAdministrator, classId, { cohortYear: 2027 });
    await classes.setPjmk(scaffoldAdministrator, classId, pjmkLecturerId);
    await classes.addLecturers(scaffoldAdministrator, classId, [firstPengampuId, secondPengampuId]);
    await classes.removeStudent(scaffoldAdministrator, classId, firstStudentId);
    await grades.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 3,
      edits: [{ studentId: thirdStudentId, revision: null, method: "angka", numericGrade: 92 }],
    });

    const refreshed = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhun", examType: "uas" },
      "xlsx",
    );

    if (!refreshed.ok) throw new Error(refreshed.error.message);

    const refreshedSheet = await loadDhunSheet(refreshed.data.bytes);
    const refreshedText = sheetRowsText(refreshedSheet).join("\n");

    expect(refreshedText).toContain("Nama Kelas & Angkatan: S2 - MIKG - 2027");
    expect(refreshedText).not.toContain("042111001");
    expect(refreshedText).toContain("Jumlah Peserta Terdaftar: 37");
    expect(refreshedText).toContain("drg. R. Aditya, Sp.KG");
    expect(refreshedText).toContain("drg. Maya Putri, Sp.KG");
    expect(refreshedText).toContain("drg. Hendra Wijaya, Sp.BM");
    expect(refreshedText).toContain("NIP: 19800003");
    expect(refreshed.data.fileName).toBe(
      "DHUN-UAS_S2-MIKG-2027_Bedah-Mulut-Maksilofasial_Ganjil-2026.xlsx",
    );
  });
});
