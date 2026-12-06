import ExcelJS from "exceljs";
import type { AssignedLecturer } from "@/modules/classes";
import {
  DHUN_DOCUMENT_TITLE,
  formatCourseLabel,
  formatExamTypeLabel,
  formatExamTypeShort,
  formatLecturersSummary,
  formatLetterGrade,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
} from "./document-metadata";
import {
  addKopTitleRows,
  applySheetPrintConfig,
  estimateKopRowHeight,
  estimateNameRowHeight,
  headerFill,
  styleKopPairRows,
  thinBorder,
  writeTextCell,
} from "./document-xlsx-shared";
import type { DhunDocumentModel, DocumentStudent } from "./types";

const TOTAL_COLUMNS = 7;
const HEADER_ROW = 9;

function styleKopRows(worksheet: ExcelJS.Worksheet, model: DhunDocumentModel): void {
  const { context } = model;
  const examLeft = `Jenis Ujian: ${formatExamTypeLabel(model.examType)}`;
  const semesterRight = `Semester: ${formatSemesterLabel(context)}`;
  const programLeft = `Program Studi: ${context.program.name}`;
  const classRight = `Nama Kelas & Angkatan: ${context.name}`;
  const courseLeft = `Mata Kuliah: ${formatCourseLabel(context)}`;
  const pjmkRight = `Dosen PJMK: ${formatPjmkSummary(context)}`;
  const lecturersLine = `Dosen Pengampu / Penguji: ${formatLecturersSummary(context)}`;

  addKopTitleRows(worksheet, DHUN_DOCUMENT_TITLE, TOTAL_COLUMNS);
  worksheet.addRow([examLeft, null, null, semesterRight]);
  worksheet.addRow([programLeft, null, null, classRight]);
  worksheet.addRow([courseLeft, null, null, pjmkRight]);
  worksheet.addRow([lecturersLine]);
  worksheet.addRow([]);

  styleKopPairRows(
    worksheet,
    [
      [4, examLeft, semesterRight],
      [5, programLeft, classRight],
      [6, courseLeft, pjmkRight],
    ],
    3,
    TOTAL_COLUMNS,
    46,
  );

  worksheet.mergeCells(7, 1, 7, TOTAL_COLUMNS);
  worksheet.getRow(7).height = estimateKopRowHeight(lecturersLine, "", 46);
  const lecturersCell = worksheet.getCell(7, 1);
  lecturersCell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
  lecturersCell.font = { size: 9.5 };
  worksheet.getRow(8).height = 8;
}

function addTableHeaders(worksheet: ExcelJS.Worksheet): void {
  const row = worksheet.addRow([
    "No",
    "NIM",
    "Nama Mahasiswa",
    "Tanda Tangan Mahasiswa (Ujian)",
    "Nilai Angka",
    "Nilai Huruf",
    "Catatan / Keterangan",
  ]);

  row.height = 28;

  for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
    const cell = row.getCell(column);
    cell.font = { bold: true, size: 9 };
    cell.fill = headerFill;
    cell.border = thinBorder;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  }
}

function styleStudentRow(row: ExcelJS.Row, student: DocumentStudent): void {
  row.height = estimateNameRowHeight(student.name, 26, 26, 10);

  for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
    const cell = row.getCell(column);
    cell.border = thinBorder;
    cell.font = { size: 9 };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  writeTextCell(row.getCell(2), student.nim, "left");
  writeTextCell(row.getCell(3), student.name, "left");
  writeTextCell(row.getCell(6), formatLetterGrade(student.letterGrade), "center");

  const numericCell = row.getCell(5);

  if (student.numericGrade === null) {
    writeTextCell(numericCell, "—", "center");

    return;
  }

  numericCell.value = student.numericGrade;
  numericCell.alignment = { horizontal: "center", vertical: "middle" };
}

function addStudentRows(worksheet: ExcelJS.Worksheet, model: DhunDocumentModel): void {
  model.students.forEach((student, index) => {
    const row = worksheet.addRow([
      index + 1,
      student.nim,
      student.name,
      "",
      student.numericGrade ?? "—",
      formatLetterGrade(student.letterGrade),
      "",
    ]);

    styleStudentRow(row, student);
  });
}

function styleBorderedRow(row: ExcelJS.Row): void {
  for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
    const cell = row.getCell(column);
    cell.border = thinBorder;
    cell.font = { size: 9 };
    cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
  }
}

function addExamMinutesSection(worksheet: ExcelJS.Worksheet, participantCount: number): void {
  worksheet.addRow([]);

  const titleRow = worksheet.addRow(["Berita Acara Ujian"]);
  titleRow.height = 20;
  worksheet.mergeCells(titleRow.number, 1, titleRow.number, TOTAL_COLUMNS);
  styleBorderedRow(titleRow);
  titleRow.getCell(1).font = { bold: true, size: 9.5 };

  const scheduleRow = worksheet.addRow([
    "Tanggal Ujian: ......................................",
    null,
    null,
    "Ruang Ujian: ........................................",
  ]);

  scheduleRow.height = 20;
  worksheet.mergeCells(scheduleRow.number, 1, scheduleRow.number, 3);
  worksheet.mergeCells(scheduleRow.number, 4, scheduleRow.number, TOTAL_COLUMNS);
  styleBorderedRow(scheduleRow);

  const countRow = worksheet.addRow([
    `Jumlah Peserta Terdaftar: ${participantCount}`,
    null,
    null,
    "Jumlah Hadir: ..................",
    null,
    "Jumlah Tidak Hadir: ..................",
  ]);

  countRow.height = 20;
  worksheet.mergeCells(countRow.number, 1, countRow.number, 3);
  worksheet.mergeCells(countRow.number, 4, countRow.number, 5);
  worksheet.mergeCells(countRow.number, 6, countRow.number, TOTAL_COLUMNS);
  styleBorderedRow(countRow);
}

type SignatureSlot = { roleLabel: string; lecturer: AssignedLecturer | null };

function addSignaturePair(
  worksheet: ExcelJS.Worksheet,
  left: SignatureSlot,
  right?: SignatureSlot,
): void {
  const lineEntries: Array<[string, string, boolean]> = [
    [left.roleLabel, right ? right.roleLabel : "", false],
    ["", "", false],
    ["", "", false],
    [formatSignatureName(left.lecturer), right ? formatSignatureName(right.lecturer) : "", true],
    [formatSignatureNip(left.lecturer), right ? formatSignatureNip(right.lecturer) : "", false],
  ];

  for (const [leftText, rightText, isBold] of lineEntries) {
    const row = worksheet.addRow([]);
    const leftCell = row.getCell(1);
    leftCell.value = leftText;
    leftCell.font = { size: 9.5, bold: isBold };
    leftCell.alignment = { horizontal: "left", vertical: "middle" };
    worksheet.mergeCells(row.number, 1, row.number, 3);

    if (right) {
      const rightCell = row.getCell(5);
      rightCell.value = rightText;
      rightCell.font = { size: 9.5, bold: isBold };
      rightCell.alignment = { horizontal: "left", vertical: "middle" };
      worksheet.mergeCells(row.number, 5, row.number, TOTAL_COLUMNS);
    }
  }
}

function addSignatureBlock(worksheet: ExcelJS.Worksheet, model: DhunDocumentModel): void {
  const pengampuSlots: SignatureSlot[] = (
    model.context.lecturers.length > 0 ? model.context.lecturers : [null]
  ).map((lecturer) => ({ roleLabel: "Dosen Pengampu / Penguji,", lecturer }));

  const allSlots: SignatureSlot[] = [
    ...pengampuSlots,
    { roleLabel: "Dosen PJMK,", lecturer: model.context.pjmk },
  ];

  for (let index = 0; index < allSlots.length; index += 2) {
    worksheet.addRow([]);
    const left = allSlots[index];

    if (left) addSignaturePair(worksheet, left, allSlots[index + 1]);
  }
}

export async function renderDhunXlsx(model: DhunDocumentModel): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("DHUN");

  styleKopRows(worksheet, model);
  addTableHeaders(worksheet);
  addStudentRows(worksheet, model);
  addExamMinutesSection(worksheet, model.students.length);
  addSignatureBlock(worksheet, model);

  worksheet.columns = [
    { width: 5 },
    { width: 15 },
    { width: 28 },
    { width: 22 },
    { width: 12 },
    { width: 11 },
    { width: 18 },
  ];

  worksheet.getColumn(2).numFmt = "@";
  worksheet.getColumn(3).numFmt = "@";
  worksheet.getColumn(6).numFmt = "@";

  const examShort = formatExamTypeShort(model.examType);

  applySheetPrintConfig(
    worksheet,
    "portrait",
    HEADER_ROW,
    `${HEADER_ROW}:${HEADER_ROW}`,
    0.4,
    `DHUN ${examShort} · ${model.context.name} · ${model.context.course.name}`,
    `Daftar Hadir Ujian dan Nilai (DHUN) — ${examShort}`,
  );

  const buffer = await workbook.xlsx.writeBuffer();

  return new Uint8Array(buffer);
}
