import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Download } from "@playwright/test";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

type ExpectedDhkContents = {
  className: string;
  pjmkName: string;
  pjmkNip: string;
  students: Array<{ nim: string; name: string }>;
};

export async function assertDownloadedDhkPdf(
  download: Download,
  expected: ExpectedDhkContents,
): Promise<void> {
  const downloadPath = await download.path();

  if (!downloadPath) throw new Error("Berkas PDF DHK tidak berhasil diunduh.");

  const bytes = new Uint8Array(await readFile(downloadPath));
  const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;
  const loadingTask = getDocument({ data: bytes, standardFontDataUrl });

  try {
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");

    expect(Math.round(viewport.width)).toBe(842);
    expect(Math.round(viewport.height)).toBe(595);
    expect(text).toContain(expected.className);
    expect(text).toContain("Pertemuan 1 s/d 16");
    expect(text).toContain("Total Hadir");
    expect(text).toContain("Persentase (%)");
    expect(text).toContain("Tanggal Pelaksanaan");
    expect(text).toContain("Paraf Dosen Pengampu");
    expect(text).toContain(expected.pjmkName);
    expect(text).toContain(`NIP: ${expected.pjmkNip}`);

    for (const student of expected.students) {
      expect(text).toContain(student.nim);
      expect(text).toContain(student.name);
    }
  } finally {
    await loadingTask.destroy();
  }
}

export async function assertDownloadedDhkXlsx(
  download: Download,
  expected: ExpectedDhkContents,
): Promise<void> {
  const downloadPath = await download.path();

  if (!downloadPath) throw new Error("Berkas XLSX DHK tidak berhasil diunduh.");

  const bytes = await readFile(downloadPath);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet("DHK");

  if (!worksheet) throw new Error("Sheet DHK tidak ditemukan pada berkas XLSX.");

  expect(worksheet.pageSetup.orientation).toBe("landscape");
  expect(worksheet.getRow(8).getCell(4).value).toBe("Pertemuan 1 s/d 16");
  expect(worksheet.getRow(9).getCell(4).value).toBe(1);
  expect(worksheet.getRow(9).getCell(19).value).toBe(16);

  const sheetText = worksheet
    .getSheetValues()
    .flat()
    .filter((value) => value !== null && value !== undefined)
    .map(String)
    .join(" ");

  expect(sheetText).toContain(expected.className);
  expect(sheetText).toContain(expected.pjmkName);
  expect(sheetText).toContain(`NIP: ${expected.pjmkNip}`);
  expect(sheetText).toContain("Tanggal Pelaksanaan");
  expect(sheetText).toContain("Paraf Dosen Pengampu");

  expected.students.forEach((student, index) => {
    const row = worksheet.getRow(10 + index);
    expect(row.getCell(2).value).toBe(student.nim);
    expect(row.getCell(2).type).toBe(ExcelJS.ValueType.String);
    expect(row.getCell(3).value).toBe(student.name);
  });
}
