import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import type {
  DocumentRequest,
  DownloadFormat,
  OperationalDocumentModel,
  OperationalDocumentsRepository,
  OperationalDocumentsService,
} from "./types";

export function createOperationalDocumentsService(
  repository: OperationalDocumentsRepository,
): OperationalDocumentsService {
  return {
    async getDocumentModel(
      _actor: Administrator,
      request: DocumentRequest,
    ): Promise<Result<OperationalDocumentModel>> {
      return success(repository.getDocumentModel(request));
    },
    async renderDownload(
      _actor: Administrator,
      request: DocumentRequest,
      format: DownloadFormat,
    ): Promise<Result<Download>> {
      return success(await repository.renderDownload(request, format));
    },
  };
}
