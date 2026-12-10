import "server-only";
import { resolve } from "node:path";
import {
  createLiveResetGateway,
  createLiveResetStackAdapter,
  createResetHandler,
  createResumableResetExecutor,
} from "@/modules/system-operations";
import {
  pauseArchiveReconcilerForReset,
  resumeArchiveReconcilerAfterReset,
} from "@/server/archive";
import { readResetEnvironment } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import { applyOfficialMigrations, applyOfficialSeed } from "@/server/db/official-runners.mjs";
import { applicationWorkGate } from "./work-gate";

const resetAdapter = createLiveResetStackAdapter({
  workGate: applicationWorkGate,
  pauseReconciler: pauseArchiveReconcilerForReset,
  resumeReconciler: resumeArchiveReconcilerAfterReset,
  closeAppDatabase: closeDatabase,
  applyOfficialMigrations,
  applyOfficialSeed,
  migrationsFolder: resolve(process.cwd(), "src/server/db/migrations"),
});

export const POST = createResetHandler({
  readConfig: readResetEnvironment,
  gateway: createLiveResetGateway(),
  executeReset: createResumableResetExecutor(resetAdapter),
});
