import { renderDhkPdf } from "./dhk-pdf-renderer";
import { renderDhkXlsx } from "./dhk-xlsx-renderer";
import { PDF_CONTENT_TYPE, XLSX_CONTENT_TYPE, buildDocumentFileName } from "./document-metadata";
import type {
  DhkDocumentModel,
  DocumentRequest,
  DownloadFormat,
  OperationalDocumentModel,
  OperationalDocumentsRepository,
} from "./types";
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

export class DhkOperationalDocumentsRepository implements OperationalDocumentsRepository {
  getDocumentModel(_request: DocumentRequest): OperationalDocumentModel {
    throw new Error("Non-DHK document models are not implemented on this repository.");
  }

  renderDownload(
    _request: DocumentRequest,
    format: DownloadFormat,
    model: OperationalDocumentModel,
  ): Promise<Download> {
    if (model.kind !== "dhk") {
      throw new Error("Non-DHK document rendering is not implemented on this repository.");
    }

    return renderDhkDownload(model, format);
  }
}
