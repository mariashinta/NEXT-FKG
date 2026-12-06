import type { Download } from "@/modules/shared";
import { buildDocumentFileName, PDF_CONTENT_TYPE, XLSX_CONTENT_TYPE } from "./document-metadata";
import { renderFilledGradeFormPdf } from "./filled-grade-form-pdf-renderer";
import { renderFilledGradeFormXlsx } from "./filled-grade-form-xlsx-renderer";
import type { FilledGradeFormDocumentModel, DownloadFormat } from "./types";

export async function renderFilledGradeFormDownload(
  model: FilledGradeFormDocumentModel,
  format: DownloadFormat,
): Promise<Download> {
  return {
    contentType: format === "pdf" ? PDF_CONTENT_TYPE : XLSX_CONTENT_TYPE,
    fileName: buildDocumentFileName(model, format),
    bytes:
      format === "pdf"
        ? await renderFilledGradeFormPdf(model)
        : await renderFilledGradeFormXlsx(model),
  };
}
