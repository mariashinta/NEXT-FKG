import ExcelJS from "exceljs";
import {
  DHK_DOCUMENT_TITLE,
  formatCourseLabel,
  formatLecturersSummary,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
} from "./document-metadata";
import {
  addKopTitleRows,
  applySheetPrintConfig,
  estimateNameRowHeight,
  headerFill,
  styleKopPairRows,
  thinBorder,
  writeTextCell,
} from "./document-xlsx-shared";
import type { DhkDocumentModel } from "./types";

const TOTAL_COLUMNS = 21;
const MEETING_START_COLUMN = 4;
const HEADER_START_ROW = 8;
const HEADER_END_ROW = 9;

function styleKopRows(worksheet: ExcelJS.Worksheet, model: DhkDocumentModel): void {
  const { context } = model;
  const semesterLeft = `Semester: ${formatSemesterLabel(context)}`;
  const programRight = `Program Studi: ${context.program.name}`;
  const courseLeft = `Mata Kuliah: ${formatCourseLabel(context)}`;
  const classRight = `Nama Kelas & Angkatan: ${context.name}`;
  const pjmkLeft = `Dosen PJMK: ${formatPjmkSummary(context)}`;
  const lecturersRight = `Pengampu: ${formatLecturersSummary(context)}`;

  addKopTitleRows(worksheet, DHK_DOCUMENT_TITLE, TOTAL_COLUMNS);
  worksheet.addRow([semesterLeft, ...Array.from({ length: 9 }, () => null), programRight]);
  worksheet.addRow([courseLeft, ...Array.from({ length: 9 }, () => null), classRight]);
  worksheet.addRow([pjmkLeft, ...Array.from({ length: 9 }, () => null), lecturersRight]);
  worksheet.addRow([]);

  styleKopPairRows(
    worksheet,
    [
      [4, semesterLeft, programRight],
      [5, courseLeft, classRight],
      [6, pjmkLeft, lecturersRight],
    ],
    10,
    TOTAL_COLUMNS,
    62,
  );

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

function styleStudentCell(cell: ExcelJS.Cell, column: number, nim: string, name: string): void {
  cell.border = thinBorder;
  cell.font = { size: 9 };

  if (column === 1) {
    cell.alignment = { horizontal: "center", vertical: "middle" };

    return;
  }

  if (column === 2) {
    writeTextCell(cell, nim, "left");

    return;
  }

  if (column === 3) {
    writeTextCell(cell, name, "left");

    return;
  }

  cell.alignment = { horizontal: "center", vertical: "middle" };
}

function addStudentRows(worksheet: ExcelJS.Worksheet, model: DhkDocumentModel): void {
  const emptyMeetings = Array.from({ length: model.meetingCount }, () => "");

  model.students.forEach((student, index) => {
    const row = worksheet.addRow([index + 1, student.nim, student.name, ...emptyMeetings, "", ""]);
    row.height = estimateNameRowHeight(student.name, 30, 20, 6);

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

  applySheetPrintConfig(
    worksheet,
    "landscape",
    HEADER_END_ROW,
    `${HEADER_START_ROW}:${HEADER_END_ROW}`,
    0.35,
    `${model.context.name} · ${model.context.course.name}`,
    "Daftar Hadir Kuliah (DHK)",
  );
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
