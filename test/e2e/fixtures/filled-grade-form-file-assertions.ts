import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Download } from "@playwright/test";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export type ExpectedFilledGradeStudent = {
  nim: string;
  name: string;
  numericGrade: number | null;
  letterGrade: string | null;
};

export type ExpectedFilledGradeFormContents = {
  className: string;
  courseLabel: string;
  programName: string;
  pjmk: { name: string; nip: string };
  pengampu: Array<{ name: string; nip: string }>;
  students: ExpectedFilledGradeStudent[];
  excludedText?: string[];
};

const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;

export async function assertDownloadedFilledGradeFormPdf(
  download: Download,
  expected: ExpectedFilledGradeFormContents,
): Promise<void> {
  const downloadPath = await download.path();

  if (!downloadPath) throw new Error("Berkas PDF Formulir Nilai Terisi tidak berhasil diunduh.");

  const bytes = new Uint8Array(await readFile(downloadPath));
  const loadingTask = getDocument({ data: bytes, standardFontDataUrl });

  try {
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    const text = content.items
      .flatMap((item) => ("str" in item && item.str.trim().length > 0 ? [item.str.trim()] : []))
      .join(" ")
      .replace(/\s+/g, " ");

    expect(Math.round(viewport.width)).toBe(595);
    expect(Math.round(viewport.height)).toBe(842);
    expect(text).toContain("DOKUMEN: FORMULIR NILAI TERISI");
    expect(text).toContain(expected.className);
    expect(text).toContain(expected.courseLabel);
    expect(text).toContain(expected.programName);
    expect(text).toContain("Nilai Angka (0–100)");
    expect(text).toContain("Nilai Huruf (A/B+/B/C+/C/D/E)");
    expect(text).toContain("Status Kelulusan / Catatan");
    expect(text).toContain("A >= 85 | B+ >= 75 | B >= 65 | C+ >= 55 | C >= 45 | D >= 35 | E < 35");
    expect(text).toContain("Dosen Pengampu,");
    expect(text).toContain("Dosen PJMK,");
    expect(text).toContain(expected.pjmk.name);
    expect(text).toContain(`NIP: ${expected.pjmk.nip}`);

    for (const lecturer of expected.pengampu) {
      expect(text).toContain(lecturer.name);
      expect(text).toContain(`NIP: ${lecturer.nip}`);
    }

    let normalizedText = text;

    // Firefox inserts a hyphen when a long identifier wraps across PDF lines.
    normalizedText = normalizedText.replace(/(\S)-\s+(?=\S)/g, "$1");

    for (const student of expected.students) {
      normalizedText = normalizedText.replaceAll(student.nim, `${student.nim} `);
    }

    normalizedText = normalizedText.replace(/\s+/g, " ");

    for (const student of expected.students) {
      const numericText = student.numericGrade === null ? "—" : String(student.numericGrade);
      const letterText = student.letterGrade ?? "—";
      expect(normalizedText).toContain(
        `${student.nim} ${student.name} ${numericText} ${letterText}`,
      );
    }

    for (const excluded of expected.excludedText ?? []) {
      expect(normalizedText).not.toContain(excluded);
    }
  } finally {
    await loadingTask.destroy();
  }
}

export async function assertDownloadedFilledGradeFormXlsx(
  download: Download,
  expected: ExpectedFilledGradeFormContents,
): Promise<void> {
  const downloadPath = await download.path();

  if (!downloadPath) throw new Error("Berkas XLSX Formulir Nilai Terisi tidak berhasil diunduh.");

  const bytes = await readFile(downloadPath);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet("Nilai");

  if (!worksheet) throw new Error("Sheet Nilai tidak ditemukan pada berkas XLSX.");

  expect(worksheet.pageSetup.orientation).toBe("portrait");
  expect(worksheet.pageSetup.paperSize).toBe(9);
  expect(worksheet.getRow(8).getCell(4).value).toBe("Nilai Angka (0–100)");
  expect(worksheet.getRow(8).getCell(5).value).toBe("Nilai Huruf (A/B+/B/C+/C/D/E)");
  expect(worksheet.getRow(8).getCell(6).value).toBe("Status Kelulusan / Catatan");

  const sheetText = worksheet
    .getSheetValues()
    .flat()
    .filter((value) => value !== null && value !== undefined)
    .map(String)
    .join(" ");

  expect(sheetText).toContain("DOKUMEN: FORMULIR NILAI TERISI");
  expect(sheetText).toContain(expected.className);
  expect(sheetText).toContain(expected.courseLabel);
  expect(sheetText).toContain(expected.programName);
  expect(sheetText).toContain("A ≥ 85 | B+ ≥ 75 | B ≥ 65 | C+ ≥ 55 | C ≥ 45 | D ≥ 35 | E < 35");
  expect(sheetText).toContain("Dosen Pengampu,");
  expect(sheetText).toContain("Dosen PJMK,");
  expect(sheetText).toContain(expected.pjmk.name);
  expect(sheetText).toContain(`NIP: ${expected.pjmk.nip}`);

  for (const lecturer of expected.pengampu) {
    expect(sheetText).toContain(lecturer.name);
    expect(sheetText).toContain(`NIP: ${lecturer.nip}`);
  }

  expected.students.forEach((student, index) => {
    const row = worksheet.getRow(9 + index);
    expect(row.getCell(2).value).toBe(student.nim);
    expect(row.getCell(2).type).toBe(ExcelJS.ValueType.String);
    expect(row.getCell(2).numFmt).toBe("@");
    expect(row.getCell(3).value).toBe(student.name);
    expect(row.getCell(3).type).toBe(ExcelJS.ValueType.String);
    expect(row.getCell(4).value).toBe(student.numericGrade ?? "—");
    expect(row.getCell(5).value).toBe(student.letterGrade ?? "—");
    expect(row.getCell(6).value).toBeNull();
  });
}
