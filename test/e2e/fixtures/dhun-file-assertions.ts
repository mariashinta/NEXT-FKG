import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Download } from "@playwright/test";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export type ExpectedDhunStudent = {
  nim: string;
  name: string;
  numericGrade: number | null;
  letterGrade: string;
};

export type ExpectedDhunFileContents = {
  className: string;
  examType: "uas" | "uts";
  pjmk: { name: string; nip: string };
  pengampu: Array<{ name: string; nip: string }>;
  excludedNames: string[];
  students: ExpectedDhunStudent[];
};

function expectedExamLabel(examType: "uas" | "uts"): string {
  return examType === "uts" ? "Ujian Tengah Semester (UTS)" : "Ujian Akhir Semester (UAS)";
}

export async function assertDownloadedDhunPdf(
  download: Download,
  expected: ExpectedDhunFileContents,
): Promise<void> {
  const downloadPath = await download.path();

  if (!downloadPath) throw new Error("Berkas PDF DHUN tidak berhasil diunduh.");

  const bytes = new Uint8Array(await readFile(downloadPath));
  const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;
  const loadingTask = getDocument({ data: bytes, standardFontDataUrl });

  try {
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    const text = content.items
      .flatMap((item) => ("str" in item && item.str.trim().length > 0 ? [item.str.trim()] : []))
      .join(" ");

    expect(Math.round(viewport.width)).toBe(595);
    expect(Math.round(viewport.height)).toBe(842);
    expect(text).toContain("DAFTAR HADIR UJIAN DAN NILAI (DHUN)");
    expect(text).toContain(expectedExamLabel(expected.examType));
    expect(text).toContain(expected.className);
    expect(text).toContain("Tanda Tangan Mahasiswa (Ujian)");
    expect(text).toContain("Berita Acara Ujian");
    expect(text).toContain(`Jumlah Peserta Terdaftar: ${expected.students.length}`);
    expect(text).toContain("Dosen Pengampu / Penguji,");
    expect(text).toContain("Dosen PJMK,");
    expect(text).toContain(expected.pjmk.name);
    expect(text).toContain(`NIP: ${expected.pjmk.nip}`);
    expect(text).not.toContain("Daftar Dosen Penguji");

    for (const lecturer of expected.pengampu) {
      expect(text).toContain(lecturer.name);
      expect(text).toContain(`NIP: ${lecturer.nip}`);
    }

    for (const student of expected.students) {
      const numericText = student.numericGrade === null ? "—" : String(student.numericGrade);
      expect(text).toContain(
        `${student.nim} ${student.name} ${numericText} ${student.letterGrade}`,
      );
    }

    for (const excluded of expected.excludedNames) {
      expect(text).not.toContain(excluded);
    }
  } finally {
    await loadingTask.destroy();
  }
}

export async function assertDownloadedDhunXlsx(
  download: Download,
  expected: ExpectedDhunFileContents,
): Promise<void> {
  const downloadPath = await download.path();

  if (!downloadPath) throw new Error("Berkas XLSX DHUN tidak berhasil diunduh.");

  const bytes = await readFile(downloadPath);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet("DHUN");

  if (!worksheet) throw new Error("Sheet DHUN tidak ditemukan pada berkas XLSX.");

  expect(worksheet.pageSetup.orientation).toBe("portrait");
  expect(worksheet.pageSetup.paperSize).toBe(9);
  expect(worksheet.getRow(9).getCell(4).value).toBe("Tanda Tangan Mahasiswa (Ujian)");
  expect(worksheet.getRow(9).getCell(5).value).toBe("Nilai Angka");
  expect(worksheet.getRow(9).getCell(6).value).toBe("Nilai Huruf");

  const sheetText = worksheet
    .getSheetValues()
    .flat()
    .filter((value) => value !== null && value !== undefined)
    .map(String)
    .join(" ");

  expect(sheetText).toContain(expected.className);
  expect(sheetText).toContain(expectedExamLabel(expected.examType));
  expect(sheetText).toContain("Berita Acara Ujian");
  expect(sheetText).toContain(`Jumlah Peserta Terdaftar: ${expected.students.length}`);
  expect(sheetText).toContain("Dosen Pengampu / Penguji,");
  expect(sheetText).toContain("Dosen PJMK,");
  expect(sheetText).toContain(expected.pjmk.name);
  expect(sheetText).toContain(`NIP: ${expected.pjmk.nip}`);
  expect(sheetText).not.toContain("Daftar Dosen Penguji");

  for (const lecturer of expected.pengampu) {
    expect(sheetText).toContain(lecturer.name);
    expect(sheetText).toContain(`NIP: ${lecturer.nip}`);
  }

  for (const excluded of expected.excludedNames) {
    expect(sheetText).not.toContain(excluded);
  }

  expected.students.forEach((student, index) => {
    const row = worksheet.getRow(10 + index);
    expect(row.getCell(2).value).toBe(student.nim);
    expect(row.getCell(2).type).toBe(ExcelJS.ValueType.String);
    expect(row.getCell(2).numFmt).toBe("@");
    expect(row.getCell(3).value).toBe(student.name);
    expect(row.getCell(3).type).toBe(ExcelJS.ValueType.String);
    expect(row.getCell(5).value).toBe(student.numericGrade ?? "—");
    expect(row.getCell(6).value).toBe(student.letterGrade);
  });
}
