import { renderDhkPdf } from "./dhk-pdf-renderer";
import { renderDhkXlsx } from "./dhk-xlsx-renderer";
import { PDF_CONTENT_TYPE, XLSX_CONTENT_TYPE, buildDocumentFileName } from "./document-metadata";
import type { DhkDocumentModel, DownloadFormat } from "./types";
import type { Download } from "@/modules/shared";

export async function renderDhkDownload(
  model: DhkDocumentModel,
  format: DownloadFormat,
): Promise<Download> {
  return {
    contentType: format === "pdf" ? PDF_CONTENT_TYPE : XLSX_CONTENT_TYPE,
    fileName: buildDocumentFileName(model, format),
    bytes: format === "pdf" ? await renderDhkPdf(model) : await renderDhkXlsx(model),
  };
}
