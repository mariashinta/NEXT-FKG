import "server-only";
import { createLiveResetGateway, createResetHandler } from "@/modules/system-operations";
import { readResetEnvironment } from "@/server/config";

export const POST = createResetHandler({
  readConfig: readResetEnvironment,
  gateway: createLiveResetGateway(),
});
