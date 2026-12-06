import { success } from "@/modules/shared";
import type { ClassDocumentSnapshotReader } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import { mockClassDocumentSnapshot, mockDocumentModel } from "./mocks";
import { createMockDocumentDownload } from "./mock-files";
import { renderDhkDownload } from "./dhk-renderer";
import { renderDhunDownload } from "./dhun-renderer";
import type {
  DocumentRequest,
  DownloadFormat,
  OperationalDocumentModel,
  OperationalDocumentsRepository,
} from "./types";
import type { Download } from "@/modules/shared";

export class MemoryOperationalDocumentsRepository
  implements OperationalDocumentsRepository, ClassDocumentSnapshotReader
{
  async getClassDocumentSnapshot(_actor: Administrator, classId: string) {
    return success(mockClassDocumentSnapshot(classId));
  }

  getDocumentModel(request: DocumentRequest): OperationalDocumentModel {
    return mockDocumentModel(request);
  }

  renderDownload(
    request: DocumentRequest,
    format: DownloadFormat,
    model: OperationalDocumentModel,
  ): Promise<Download> {
    if (model.kind === "dhk") {
      return renderDhkDownload(model, format);
    }

    if (model.kind === "dhun") {
      return renderDhunDownload(model, format);
    }

    return createMockDocumentDownload(request, format, model);
  }
}
