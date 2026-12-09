"use server";

import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import { requireAdministrator } from "@/server/identity";
import { operationalDocumentsService } from "@/server/operational-documents";
import { withServerActionWorkPermit } from "@/server/system/work-gate";
import { createOperationalDocumentActionHandlers } from "./operational-documents-handler";

const operationalDocumentActions = createOperationalDocumentActionHandlers({
  requireAdministrator,
  documentsService: operationalDocumentsService,
});

export async function getDocumentModelAction(
  request: DocumentRequest,
): Promise<Result<OperationalDocumentModel>> {
  return withServerActionWorkPermit(() => operationalDocumentActions.getDocumentModel(request));
}
