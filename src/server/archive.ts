import "server-only";
import { createArchiveHistoryService, createArchiveUploadService } from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";

const repository = new PostgresArchiveRepository(
  createSeaweedFsArchiveObjectStoreFromEnvironment(),
);

export const archiveHistoryService = createArchiveHistoryService(repository);

export const archiveUploadService = createArchiveUploadService(repository);
