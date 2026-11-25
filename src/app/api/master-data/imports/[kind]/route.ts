import { createMasterDataService, MemoryMasterDataRepository } from "@/modules/master-data";
import { lecturerImportService, studentImportService } from "@/server/master-data";
import { authorizeAdministrator } from "@/server/identity";
import { createImportPostHandler } from "./import-handler";

export const POST = createImportPostHandler({
  authorize: authorizeAdministrator,
  service: createMasterDataService(
    new MemoryMasterDataRepository(),
    studentImportService,
    lecturerImportService,
  ),
});
