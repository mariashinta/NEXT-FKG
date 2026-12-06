import { renderDhkDownload } from "./dhk-renderer";
import { renderDhunDownload } from "./dhun-renderer";
import type {
  DocumentRequest,
  DownloadFormat,
  OperationalDocumentModel,
  OperationalDocumentsRepository,
} from "./types";
import type { Download } from "@/modules/shared";

export class LiveOperationalDocumentsRepository implements OperationalDocumentsRepository {
  getDocumentModel(_request: DocumentRequest): OperationalDocumentModel {
    throw new Error("Scaffold document models are not implemented on this repository.");
  }

  renderDownload(
    _request: DocumentRequest,
    format: DownloadFormat,
    model: OperationalDocumentModel,
  ): Promise<Download> {
    if (model.kind === "dhk") {
      return renderDhkDownload(model, format);
    }

    if (model.kind === "dhun") {
      return renderDhunDownload(model, format);
    }

    throw new Error("Filled grade form rendering is not implemented on this repository.");
  }
}
