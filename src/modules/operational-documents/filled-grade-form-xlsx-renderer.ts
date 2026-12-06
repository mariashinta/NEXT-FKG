import ExcelJS from "exceljs";
import type { AssignedLecturer } from "@/modules/classes";
import {
  FILLED_GRADE_FORM_DOCUMENT_TITLE,
  formatCourseLabel,
  formatLecturersSummary,
  formatLetterGrade,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
  formatNumericGrade,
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
import type { FilledGradeFormDocumentModel } from "./types";

const TOTAL_COLUMNS = 6;
const HEADER_ROW = 8;
const GRADE_SCALE = "A ≥ 85 | B+ ≥ 75 | B ≥ 65 | C+ ≥ 55 | C ≥ 45 | D ≥ 35 | E < 35";

function addMetadataRows(worksheet: ExcelJS.Worksheet, model: FilledGradeFormDocumentModel): void {
  const { context } = model;
  const semester = `Semester: ${formatSemesterLabel(context)}`;
  const className = `Nama Kelas & Angkatan: ${context.name}`;
  const program = `Program Studi: ${context.program.name}`;
  const course = `Mata Kuliah: ${formatCourseLabel(context)}`;
  const pjmk = `Dosen PJMK: ${formatPjmkSummary(context)}`;
  const lecturers = `Dosen Pengampu: ${formatLecturersSummary(context)}`;

  addKopTitleRows(worksheet, FILLED_GRADE_FORM_DOCUMENT_TITLE, TOTAL_COLUMNS);
  worksheet.addRow([semester, null, null, className]);
  worksheet.addRow([program, null, null, course]);
  worksheet.addRow([pjmk, null, null, lecturers]);
  styleKopPairRows(
    worksheet,
    [
      [4, semester, className],
      [5, program, course],
      [6, pjmk, lecturers],
    ],
    3,
    TOTAL_COLUMNS,
    42,
  );
  worksheet.getRow(7).height = 8;
}

function addTableHeaders(worksheet: ExcelJS.Worksheet): void {
  const row = worksheet.addRow([
    "No",
    "NIM",
    "Nama Mahasiswa",
    "Nilai Angka (0–100)",
    "Nilai Huruf (A/B+/B/C+/C/D/E)",
    "Status Kelulusan / Catatan",
  ]);

  row.height = 32;

  for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
    const cell = row.getCell(column);
    cell.font = { bold: true, size: 9 };
    cell.fill = headerFill;
    cell.border = thinBorder;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  }
}

function addStudentRows(worksheet: ExcelJS.Worksheet, model: FilledGradeFormDocumentModel): void {
  model.students.forEach((student, index) => {
    const row = worksheet.addRow([
      index + 1,
      student.nim,
      student.name,
      student.numericGrade ?? formatNumericGrade(null),
      formatLetterGrade(student.letterGrade),
      null,
    ]);

    row.height = estimateNameRowHeight(student.name, 28, 26, 10);

    for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
      const cell = row.getCell(column);
      cell.border = thinBorder;
      cell.font = { size: 9 };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }

    writeTextCell(row.getCell(2), student.nim, "left");
    writeTextCell(row.getCell(3), student.name, "left");
    writeTextCell(row.getCell(5), formatLetterGrade(student.letterGrade), "center");

    if (student.numericGrade === null) {
      writeTextCell(row.getCell(4), formatNumericGrade(null), "center");
    }
  });
}

type SignatureSlot = { label: string; lecturer: AssignedLecturer | null };

function addSignaturePair(
  worksheet: ExcelJS.Worksheet,
  left: SignatureSlot,
  right?: SignatureSlot,
): void {
  const entries: Array<[string, string, boolean]> = [
    [left.label, right?.label ?? "", false],
    ["", "", false],
    ["", "", false],
    [formatSignatureName(left.lecturer), right ? formatSignatureName(right.lecturer) : "", true],
    [formatSignatureNip(left.lecturer), right ? formatSignatureNip(right.lecturer) : "", false],
  ];

  for (const [leftText, rightText, bold] of entries) {
    const row = worksheet.addRow([]);
    const leftCell = row.getCell(1);
    leftCell.value = leftText;
    leftCell.font = { size: 9.5, bold };
    leftCell.alignment = { horizontal: "left", vertical: "middle" };
    worksheet.mergeCells(row.number, 1, row.number, 3);

    if (right) {
      const rightCell = row.getCell(4);
      rightCell.value = rightText;
      rightCell.font = { size: 9.5, bold };
      rightCell.alignment = { horizontal: "left", vertical: "middle" };
      worksheet.mergeCells(row.number, 4, row.number, TOTAL_COLUMNS);
    }
  }
}

function addSignatureBlock(
  worksheet: ExcelJS.Worksheet,
  model: FilledGradeFormDocumentModel,
): void {
  worksheet.addRow([GRADE_SCALE]);
  const scaleRow = worksheet.lastRow;

  if (scaleRow) {
    worksheet.mergeCells(scaleRow.number, 1, scaleRow.number, TOTAL_COLUMNS);
    scaleRow.getCell(1).font = { size: 9, italic: true };
    scaleRow.getCell(1).alignment = { horizontal: "left", vertical: "middle", wrapText: true };
    scaleRow.height = 24;
  }

  worksheet.addRow([]);

  const slots: SignatureSlot[] = [
    ...(model.context.lecturers.length > 0 ? model.context.lecturers : [null]).map((lecturer) => ({
      label: "Dosen Pengampu,",
      lecturer,
    })),
    { label: "Dosen PJMK,", lecturer: model.context.pjmk },
  ];

  for (let index = 0; index < slots.length; index += 2) {
    const left = slots[index];

    if (left) addSignaturePair(worksheet, left, slots[index + 1]);
  }
}

export async function renderFilledGradeFormXlsx(
  model: FilledGradeFormDocumentModel,
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Nilai");

  addMetadataRows(worksheet, model);
  addTableHeaders(worksheet);
  addStudentRows(worksheet, model);
  addSignatureBlock(worksheet, model);

  worksheet.columns = [
    { width: 6 },
    { width: 15 },
    { width: 28 },
    { width: 17 },
    { width: 21 },
    { width: 28 },
  ];
  worksheet.getColumn(2).numFmt = "@";
  worksheet.getColumn(3).numFmt = "@";
  worksheet.getColumn(5).numFmt = "@";
  worksheet.getColumn(6).numFmt = "@";

  applySheetPrintConfig(
    worksheet,
    "portrait",
    HEADER_ROW,
    `${HEADER_ROW}:${HEADER_ROW}`,
    0.4,
    `Nilai · ${model.context.name} · ${model.context.course.name}`,
    "Formulir Nilai Terisi",
  );

  const buffer = await workbook.xlsx.writeBuffer();

  return new Uint8Array(buffer);
}
