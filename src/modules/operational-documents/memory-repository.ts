import { mockDocumentModel } from "./mocks";
import { createMockDocumentDownload } from "./mock-files";
import type {
  DocumentRequest,
  DownloadFormat,
  OperationalDocumentModel,
  OperationalDocumentsRepository,
} from "./types";
import type { Download } from "@/modules/shared";

export class MemoryOperationalDocumentsRepository implements OperationalDocumentsRepository {
  getDocumentModel(request: DocumentRequest): OperationalDocumentModel {
    return mockDocumentModel(request);
  }

  renderDownload(request: DocumentRequest, format: DownloadFormat): Promise<Download> {
    return createMockDocumentDownload(request, format);
  }
}
