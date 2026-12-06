import { Document, Page, Text, renderToBuffer } from "@react-pdf/renderer";
import ExcelJS from "exceljs";
import { createElement } from "react";
import type { Download } from "@/modules/shared";
import { PDF_CONTENT_TYPE, XLSX_CONTENT_TYPE, buildDocumentFileName } from "./document-metadata";
import type {
  DocumentRequest,
  DocumentStudent,
  DownloadFormat,
  OperationalDocumentModel,
} from "./types";

async function createPdf(title: string): Promise<Uint8Array> {
  const text = createElement(
    Text,
    { style: { fontSize: 12, marginTop: 60, marginLeft: 72 } },
    title,
  );

  const page = createElement(Page, { size: "LETTER" }, text);
  const document = createElement(Document, {}, page);

  return new Uint8Array(await renderToBuffer(document));
}

function studentRows(model: OperationalDocumentModel): (string | number | null)[][] {
  if (model.kind !== "filled-grade-form") return [];

  const gradeRow = (student: DocumentStudent): (string | number | null)[] => [
    student.nim,
    student.name,
    student.numericGrade,
    student.letterGrade,
  ];

  return model.students.map(gradeRow);
}

export async function createMockDocumentDownload(
  _request: DocumentRequest,
  format: DownloadFormat,
  model: OperationalDocumentModel,
): Promise<Download> {
  const title = `${model.kind} ${model.context.name} ${model.context.course.name} ${model.context.semester.term} ${model.context.semester.startYear}`;
  const fileName = buildDocumentFileName(model, format);

  if (format === "pdf") {
    return { contentType: PDF_CONTENT_TYPE, fileName, bytes: await createPdf(title) };
  }

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(title.slice(0, 31));
  worksheet.addRow(["NIM", "Nama Mahasiswa", "Nilai Angka", "Nilai Huruf"]);
  studentRows(model).forEach((row) => worksheet.addRow(row));

  const buffer = await workbook.xlsx.writeBuffer();

  return { contentType: XLSX_CONTENT_TYPE, fileName, bytes: new Uint8Array(buffer) };
}
