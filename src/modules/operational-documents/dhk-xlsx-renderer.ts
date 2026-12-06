import ExcelJS from "exceljs";
import {
  DHK_DOCUMENT_TITLE,
  DHK_INSTITUTION_TITLE,
  DHK_SYSTEM_SUBTITLE,
  formatCourseLabel,
  formatLecturersSummary,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
} from "./document-metadata";
import type { DhkDocumentModel } from "./types";

const TOTAL_COLUMNS = 21;
const MEETING_START_COLUMN = 4;
const HEADER_START_ROW = 8;
const HEADER_END_ROW = 9;

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

const headerFill: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE2E8F0" },
};

function estimateKopRowHeight(leftText: string, rightText: string): number {
  const longest = Math.max(leftText.length, rightText.length);
  const lineCount = Math.max(1, Math.ceil(longest / 62));

  return Math.max(20, lineCount * 14 + 6);
}

function styleKopRows(worksheet: ExcelJS.Worksheet, model: DhkDocumentModel): void {
  const { context } = model;
  const semesterLeft = `Semester: ${formatSemesterLabel(context)}`;
  const programRight = `Program Studi: ${context.program.name}`;
  const courseLeft = `Mata Kuliah: ${formatCourseLabel(context)}`;
  const classRight = `Nama Kelas & Angkatan: ${context.name}`;
  const pjmkLeft = `Dosen PJMK: ${formatPjmkSummary(context)}`;
  const lecturersRight = `Pengampu: ${formatLecturersSummary(context)}`;

  worksheet.addRow([DHK_INSTITUTION_TITLE]);
  worksheet.addRow([DHK_SYSTEM_SUBTITLE]);
  worksheet.addRow([DHK_DOCUMENT_TITLE]);
  worksheet.addRow([semesterLeft, ...Array.from({ length: 9 }, () => null), programRight]);
  worksheet.addRow([courseLeft, ...Array.from({ length: 9 }, () => null), classRight]);
  worksheet.addRow([pjmkLeft, ...Array.from({ length: 9 }, () => null), lecturersRight]);
  worksheet.addRow([]);

  for (const rowNumber of [1, 2, 3]) {
    worksheet.mergeCells(rowNumber, 1, rowNumber, TOTAL_COLUMNS);
    const cell = worksheet.getCell(rowNumber, 1);
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.font = { bold: rowNumber !== 2, size: rowNumber === 1 ? 12 : 10 };
  }

  const pairLengths: Array<[number, string, string]> = [
    [4, semesterLeft, programRight],
    [5, courseLeft, classRight],
    [6, pjmkLeft, lecturersRight],
  ];

  for (const [rowNumber, leftText, rightText] of pairLengths) {
    worksheet.mergeCells(rowNumber, 1, rowNumber, 10);
    worksheet.mergeCells(rowNumber, 11, rowNumber, TOTAL_COLUMNS);
    worksheet.getRow(rowNumber).height = estimateKopRowHeight(leftText, rightText);

    for (const column of [1, 11]) {
      const cell = worksheet.getCell(rowNumber, column);
      cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
      cell.font = { size: 9.5 };
    }
  }

  worksheet.getRow(7).height = 8;
}

function addTableHeaders(worksheet: ExcelJS.Worksheet, meetingCount: number): void {
  const groupRow = worksheet.addRow([
    "No",
    "NIM",
    "Nama Mahasiswa",
    "Pertemuan 1 s/d 16",
    ...Array.from({ length: meetingCount - 1 }, () => null),
    "Total Hadir",
    "Persentase (%)",
  ]);

  const subRow = worksheet.addRow([
    null,
    null,
    null,
    ...Array.from({ length: meetingCount }, (_, index) => index + 1),
    null,
    null,
  ]);

  worksheet.mergeCells(groupRow.number, 1, subRow.number, 1);
  worksheet.mergeCells(groupRow.number, 2, subRow.number, 2);
  worksheet.mergeCells(groupRow.number, 3, subRow.number, 3);
  worksheet.mergeCells(
    groupRow.number,
    MEETING_START_COLUMN,
    groupRow.number,
    MEETING_START_COLUMN + meetingCount - 1,
  );
  worksheet.mergeCells(groupRow.number, 20, subRow.number, 20);
  worksheet.mergeCells(groupRow.number, 21, subRow.number, 21);

  for (const row of [groupRow, subRow]) {
    row.height = 19;

    for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
      const cell = row.getCell(column);
      cell.font = { bold: true, size: 9 };
      cell.fill = headerFill;
      cell.border = thinBorder;
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
  }
}

function estimateRowHeight(name: string): number {
  const lineCount = Math.max(1, Math.ceil(name.length / 30));

  return Math.max(20, lineCount * 14 + 6);
}

function styleStudentCell(cell: ExcelJS.Cell, column: number, nim: string, name: string): void {
  cell.border = thinBorder;
  cell.font = { size: 9 };

  if (column === 1) {
    cell.alignment = { horizontal: "center", vertical: "middle" };

    return;
  }

  if (column === 2) {
    cell.value = String(nim);
    cell.numFmt = "@";
    cell.alignment = { horizontal: "left", vertical: "middle" };

    return;
  }

  if (column === 3) {
    cell.value = String(name);
    cell.numFmt = "@";
    cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };

    return;
  }

  cell.alignment = { horizontal: "center", vertical: "middle" };
}

function addStudentRows(worksheet: ExcelJS.Worksheet, model: DhkDocumentModel): void {
  const emptyMeetings = Array.from({ length: model.meetingCount }, () => "");

  model.students.forEach((student, index) => {
    const row = worksheet.addRow([index + 1, student.nim, student.name, ...emptyMeetings, "", ""]);
    row.height = estimateRowHeight(student.name);

    for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
      styleStudentCell(row.getCell(column), column, student.nim, student.name);
    }
  });
}

function addManualFooterRows(worksheet: ExcelJS.Worksheet, meetingCount: number): void {
  const blankMeetings = Array.from({ length: meetingCount }, () => "");

  for (const label of ["Tanggal Pelaksanaan", "Paraf Dosen Pengampu"]) {
    const row = worksheet.addRow([label, null, null, ...blankMeetings, "", ""]);
    row.height = 22;
    worksheet.mergeCells(row.number, 1, row.number, 3);

    for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
      const cell = row.getCell(column);
      cell.border = thinBorder;
      cell.font = { bold: column === 1, size: 8.5 };
      cell.alignment = {
        horizontal: column <= 3 ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
    }
  }
}

function addSignatureBlock(worksheet: ExcelJS.Worksheet, model: DhkDocumentModel): void {
  worksheet.addRow([]);

  const lines = [
    "Mengetahui / Mengesahkan,",
    "Dosen PJMK,",
    "",
    "",
    formatSignatureName(model.context.pjmk),
    formatSignatureNip(model.context.pjmk),
  ];

  for (const line of lines) {
    const row = worksheet.addRow([]);
    const cell = row.getCell(15);
    cell.value = line;
    cell.font = { size: 9.5, bold: line.startsWith("(") };
    cell.alignment = { horizontal: "left", vertical: "middle" };
    worksheet.mergeCells(row.number, 15, row.number, TOTAL_COLUMNS);
  }
}

function escapeHeaderFooterText(value: string): string {
  return value.replaceAll("&", "&&");
}

function configureWorksheetLayout(worksheet: ExcelJS.Worksheet, model: DhkDocumentModel): void {
  worksheet.columns = [
    { width: 5 },
    { width: 16 },
    { width: 32 },
    ...Array.from({ length: model.meetingCount }, () => ({ width: 4.5 })),
    { width: 11 },
    { width: 13 },
  ];

  worksheet.getColumn(2).numFmt = "@";
  worksheet.getColumn(3).numFmt = "@";

  worksheet.views = [{ state: "frozen", ySplit: HEADER_END_ROW }];

  worksheet.pageSetup = {
    paperSize: 9,
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `${HEADER_START_ROW}:${HEADER_END_ROW}`,
    margins: {
      left: 0.35,
      right: 0.35,
      top: 0.55,
      bottom: 0.55,
      header: 0.25,
      footer: 0.25,
    },
  };

  const classLabel = escapeHeaderFooterText(model.context.name);
  const courseLabel = escapeHeaderFooterText(model.context.course.name);

  worksheet.headerFooter = {
    oddHeader: `&L${classLabel} · ${courseLabel}&RHalaman &P dari &N`,
    oddFooter: "&CDaftar Hadir Kuliah (DHK)",
  };
}

export async function renderDhkXlsx(model: DhkDocumentModel): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("DHK");

  styleKopRows(worksheet, model);
  addTableHeaders(worksheet, model.meetingCount);
  addStudentRows(worksheet, model);
  addManualFooterRows(worksheet, model.meetingCount);
  addSignatureBlock(worksheet, model);
  configureWorksheetLayout(worksheet, model);

  const buffer = await workbook.xlsx.writeBuffer();

  return new Uint8Array(buffer);
}
