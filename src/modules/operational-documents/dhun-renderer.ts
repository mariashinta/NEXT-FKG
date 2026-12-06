import type { Download } from "@/modules/shared";
import { renderDhunPdf } from "./dhun-pdf-renderer";
import { renderDhunXlsx } from "./dhun-xlsx-renderer";
import { PDF_CONTENT_TYPE, XLSX_CONTENT_TYPE, buildDocumentFileName } from "./document-metadata";
import type { DhunDocumentModel, DownloadFormat } from "./types";

export async function renderDhunDownload(
  model: DhunDocumentModel,
  format: DownloadFormat,
): Promise<Download> {
  return {
    contentType: format === "pdf" ? PDF_CONTENT_TYPE : XLSX_CONTENT_TYPE,
    fileName: buildDocumentFileName(model, format),
    bytes: format === "pdf" ? await renderDhunPdf(model) : await renderDhunXlsx(model),
  };
}
