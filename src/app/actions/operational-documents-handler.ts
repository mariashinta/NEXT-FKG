import type { Administrator } from "@/modules/identity";
import type {
  DocumentRequest,
  OperationalDocumentModel,
  OperationalDocumentsService,
} from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";

export type OperationalDocumentActionDependencies = {
  requireAdministrator(): Promise<Result<Administrator>>;
  documentsService: Pick<OperationalDocumentsService, "getDocumentModel">;
};

/** Build testable Server Action handlers for loading operational document models. */
export function createOperationalDocumentActionHandlers(
  dependencies: OperationalDocumentActionDependencies,
) {
  return {
    async getDocumentModel(request: DocumentRequest): Promise<Result<OperationalDocumentModel>> {
      const identity = await dependencies.requireAdministrator();

      if (!identity.ok) return { ok: false, error: identity.error };

      return dependencies.documentsService.getDocumentModel(identity.data, request);
    },
  };
}
