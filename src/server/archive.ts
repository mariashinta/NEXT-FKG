import "server-only";
import { createArchiveHistoryService } from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";

export const archiveHistoryService = createArchiveHistoryService(
  new PostgresArchiveRepository(createSeaweedFsArchiveObjectStoreFromEnvironment()),
);
