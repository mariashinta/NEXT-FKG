import "server-only";
import {
  createArchiveHistoryService,
  createArchiveOperationService,
  createArchiveReconcilerRunner,
  createArchiveRemoveService,
  createArchiveSummaryService,
  createArchiveUploadService,
  type ArchiveReconcilerRunner,
} from "@/modules/archive";
import {
  PostgresArchiveReconciliationStore,
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { readArchiveReconcilerDatabaseUrl, readEnvironment } from "@/server/config";

const repository = new PostgresArchiveRepository(
  createSeaweedFsArchiveObjectStoreFromEnvironment(),
);

export const archiveHistoryService = createArchiveHistoryService(repository);

export const archiveOperationService = createArchiveOperationService(repository);

export const archiveUploadService = createArchiveUploadService(repository);

export const archiveRemoveService = createArchiveRemoveService(repository);

export const archiveSummaryService = createArchiveSummaryService(repository);

let activeReconciler:
  | {
      store: PostgresArchiveReconciliationStore;
      runner: ArchiveReconcilerRunner;
    }
  | undefined;

function hasCompleteStorageConfiguration(): boolean {
  const environment = readEnvironment();

  return Boolean(
    environment.S3_ENDPOINT &&
    environment.S3_REGION &&
    environment.S3_BUCKET &&
    environment.S3_ACCESS_KEY_ID &&
    environment.S3_SECRET_ACCESS_KEY,
  );
}

export function startArchiveReconciler(): ArchiveReconcilerRunner | null {
  if (activeReconciler) return activeReconciler.runner;

  const reconcilerUrl = readArchiveReconcilerDatabaseUrl();

  if (!reconcilerUrl || !hasCompleteStorageConfiguration()) {
    return null;
  }

  const store = new PostgresArchiveReconciliationStore(reconcilerUrl);

  const runner = createArchiveReconcilerRunner(
    store,
    createSeaweedFsArchiveObjectStoreFromEnvironment(),
  );

  activeReconciler = { store, runner };
  runner.start();

  return runner;
}

export async function stopArchiveReconciler(): Promise<void> {
  if (!activeReconciler) return;

  const current = activeReconciler;
  activeReconciler = undefined;

  await current.runner.stop();
  await current.store.close();
}
