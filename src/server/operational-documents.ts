import "server-only";
import {
  DhkOperationalDocumentsRepository,
  createOperationalDocumentsService,
} from "@/modules/operational-documents";
import { classesDataService } from "@/server/classes";

export const dhkDocumentsService = createOperationalDocumentsService({
  repository: new DhkOperationalDocumentsRepository(),
  classSnapshots: classesDataService,
});
