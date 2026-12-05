import ExcelJS from "exceljs";
import type { Download } from "@/modules/shared";
import type {
  DocumentRequest,
  DocumentStudent,
  DownloadFormat,
  OperationalDocumentModel,
} from "./types";

function documentTitle(model: OperationalDocumentModel): string {
  const label = model.kind === "dhun" ? `DHUN ${model.examType.toUpperCase()}` : model.kind;

  return `${label} ${model.context.name} ${model.context.course.name} ${model.context.semester.term} ${model.context.semester.startYear}`;
}

function createPdf(title: string): Uint8Array {
  const encoder = new TextEncoder();
  const text = `BT /F1 12 Tf 72 720 Td (${title}) Tj ET\n`;

  const objects = [
    "<</Type /Catalog /Pages 2 0 R>>",
    "<</Type /Pages /Kids [3 0 R] /Count 1>>",
    "<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources <</Font <</F1 5 0 R>>>>>>",
    `<</Length ${encoder.encode(text).byteLength}>>\nstream\n${text}endstream`,
    "<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(pdf).byteLength);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const crossReferenceOffset = encoder.encode(pdf).byteLength;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<</Size ${objects.length + 1} /Root 1 0 R>>\nstartxref\n${crossReferenceOffset}\n%%EOF`;

  return encoder.encode(pdf);
}

function documentHeaders(request: DocumentRequest): string[] {
  if (request.kind === "dhk") {
    return [
      "NIM",
      "Nama Mahasiswa",
      ...Array.from({ length: 16 }, (_, index) => `Pertemuan ${index + 1}`),
      "Rekapitulasi Kehadiran",
      "Tanda Tangan PJMK",
    ];
  }

  if (request.kind === "dhun") {
    return ["NIM", "Nama Mahasiswa", `Nilai ${request.examType.toUpperCase()}`, "Tanda Tangan"];
  }

  return ["NIM", "Nama Mahasiswa", "Nilai Angka", "Nilai Huruf"];
}

function studentRows(model: OperationalDocumentModel): (string | number | null)[][] {
  if (model.kind === "dhk") {
    return model.students.map((student) => [
      student.nim,
      student.name,
      ...Array.from({ length: model.meetingCount }, () => ""),
      "",
      "",
    ]);
  }

  if (model.kind === "dhun") {
    return model.students.map((student) => [
      student.nim,
      student.name,
      student.letterGrade ?? "—",
      "",
    ]);
  }

  const gradeRow = (student: DocumentStudent): (string | number | null)[] => [
    student.nim,
    student.name,
    student.numericGrade,
    student.letterGrade,
  ];

  return model.students.map(gradeRow);
}

function fileNameToken(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .trim()
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "") || "document"
  );
}

function documentFileName(model: OperationalDocumentModel, format: DownloadFormat): string {
  const documentType =
    model.kind === "dhun" ? `DHUN-${model.examType.toUpperCase()}` : model.kind.toUpperCase();

  const tokens = [
    documentType,
    model.context.name,
    model.context.course.name,
    `${model.context.semester.term}-${model.context.semester.startYear}`,
  ];

  return `${tokens.map(fileNameToken).join("_")}.${format}`;
}

export async function createMockDocumentDownload(
  request: DocumentRequest,
  format: DownloadFormat,
  model: OperationalDocumentModel,
): Promise<Download> {
  const title = documentTitle(model);
  const fileName = documentFileName(model, format);

  if (format === "pdf") {
    return {
      contentType: "application/pdf",
      fileName,
      bytes: createPdf(title),
    };
  }

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(request.kind === "dhk" ? "DHK" : title.slice(0, 31));
  worksheet.addRow(documentHeaders(request));
  studentRows(model).forEach((row) => worksheet.addRow(row));

  if (model.kind === "dhk") {
    worksheet.addRow(["Dosen PJMK", model.context.pjmk?.lecturer.name ?? ""]);
  }

  const buffer = await workbook.xlsx.writeBuffer();

  return {
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    fileName,
    bytes: new Uint8Array(buffer),
  };
}
