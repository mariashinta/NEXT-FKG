import { success } from "@/modules/shared";
import type { ClassDocumentSnapshotReader } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import { mockClassDocumentSnapshot, mockDocumentModel } from "./mocks";
import { createMockDocumentDownload } from "./mock-files";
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
    return createMockDocumentDownload(request, format, model);
  }
}
