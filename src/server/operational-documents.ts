import "server-only";
import { createOperationalDocumentsService } from "@/modules/operational-documents";
import { PostgresOperationalDocumentsRepository } from "@/modules/operational-documents/server";
import { classesDataService } from "@/server/classes";

const repository = new PostgresOperationalDocumentsRepository();

export const operationalDocumentsService = createOperationalDocumentsService({
  repository,
  classSnapshots: classesDataService,
  gradedSnapshots: repository,
});
