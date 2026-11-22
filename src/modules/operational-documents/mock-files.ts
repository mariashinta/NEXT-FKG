import ExcelJS from "exceljs";
import type { Download } from "@/modules/shared";
import type { DocumentRequest, DownloadFormat } from "./types";

function documentTitle(request: DocumentRequest): string {
  if (request.kind === "dhun") {
    return `DHUN ${request.examType.toUpperCase()} S2-MIKG-2026`;
  }

  return `${request.kind.toUpperCase()} S2-MIKG-2026`;
}

function createPdf(title: string): Uint8Array {
  const text = `BT /F1 12 Tf 72 720 Td (${title}) Tj ET\n`;

  const objects = [
    "<</Type /Catalog /Pages 2 0 R>>",
    "<</Type /Pages /Kids [3 0 R] /Count 1>>",
    "<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources <</Font <</F1 5 0 R>>>>>>",
    `<</Length ${text.length}>>\nstream\n${text}endstream`,
    "<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const crossReferenceOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<</Size ${objects.length + 1} /Root 1 0 R>>\nstartxref\n${crossReferenceOffset}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

function documentHeaders(request: DocumentRequest): string[] {
  if (request.kind === "dhk") {
    return [
      "NIM",
      "Nama Mahasiswa",
      ...Array.from({ length: 16 }, (_, index) => `Pertemuan ${index + 1}`),
    ];
  }

  if (request.kind === "dhun") {
    return ["NIM", "Nama Mahasiswa", `Nilai ${request.examType.toUpperCase()}`, "Tanda Tangan"];
  }

  return ["NIM", "Nama Mahasiswa", "Nilai Angka", "Nilai Huruf"];
}

export async function createMockDocumentDownload(
  request: DocumentRequest,
  format: DownloadFormat,
): Promise<Download> {
  const title = documentTitle(request);
  const kind = request.kind === "filled-grade-form" ? "formulir-nilai" : request.kind;

  if (format === "pdf") {
    return {
      contentType: "application/pdf",
      fileName: `${kind}_S2-MIKG-2026.pdf`,
      bytes: createPdf(title),
    };
  }

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(title);
  worksheet.addRow(documentHeaders(request));

  if (request.kind === "dhk") {
    worksheet.addRow(["042111001", "Sarah Amanda", ...Array.from({ length: 16 }, () => "")]);
  } else if (request.kind === "dhun") {
    worksheet.addRow(["042111001", "Sarah Amanda", "A", ""]);
  } else {
    worksheet.addRow(["042111001", "Sarah Amanda", 87.5, "A"]);
  }

  const buffer = await workbook.xlsx.writeBuffer();

  return {
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    fileName: `${kind}_S2-MIKG-2026.xlsx`,
    bytes: new Uint8Array(buffer),
  };
}
