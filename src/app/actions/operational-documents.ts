"use server";

import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import { requireAdministratorAction } from "@/server/identity";
import { operationalDocumentsService } from "@/server/operational-documents";
import { createOperationalDocumentActionHandlers } from "./operational-documents-handler";

const operationalDocumentActions = createOperationalDocumentActionHandlers({
  requireAdministrator: requireAdministratorAction,
  documentsService: operationalDocumentsService,
});

export async function getDocumentModelAction(
  request: DocumentRequest,
): Promise<Result<OperationalDocumentModel>> {
  return operationalDocumentActions.getDocumentModel(request);
}
