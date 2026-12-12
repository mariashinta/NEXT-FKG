import "server-only";
import {
  createArchiveClassStatusService,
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
import { runWithApplicationWorkPermit } from "@/server/system/work-gate";

const repository = new PostgresArchiveRepository(
  createSeaweedFsArchiveObjectStoreFromEnvironment(),
);

export const archiveHistoryService = createArchiveHistoryService(repository);

export const archiveOperationService = createArchiveOperationService(repository);

export const archiveUploadService = createArchiveUploadService(repository);

export const archiveRemoveService = createArchiveRemoveService(repository);

const summaryService = createArchiveSummaryService(repository);

export const archiveSummaryService = {
  ...summaryService,
  ...createArchiveClassStatusService(repository),
};

type ArchiveReconcilerRuntimeState = {
  activeReconciler?: {
    store: PostgresArchiveReconciliationStore;
    runner: ArchiveReconcilerRunner;
  };
  pausedForReset: boolean;
};

declare global {
  var __nextFkgArchiveReconcilerState: ArchiveReconcilerRuntimeState | undefined;
}

const archiveReconcilerState = (globalThis.__nextFkgArchiveReconcilerState ??= {
  pausedForReset: false,
});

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
  archiveReconcilerState.pausedForReset = false;

  if (archiveReconcilerState.activeReconciler) {
    return archiveReconcilerState.activeReconciler.runner;
  }

  const reconcilerUrl = readArchiveReconcilerDatabaseUrl();

  if (!reconcilerUrl || !hasCompleteStorageConfiguration()) {
    return null;
  }

  const store = new PostgresArchiveReconciliationStore(reconcilerUrl);

  const runner = createArchiveReconcilerRunner(
    store,
    createSeaweedFsArchiveObjectStoreFromEnvironment(),
    {
      runSweep: (sweep) => runWithApplicationWorkPermit(sweep, () => null),
    },
  );

  archiveReconcilerState.activeReconciler = { store, runner };
  runner.start();

  return runner;
}

export async function stopArchiveReconciler(): Promise<void> {
  archiveReconcilerState.pausedForReset = false;

  if (!archiveReconcilerState.activeReconciler) return;

  const current = archiveReconcilerState.activeReconciler;
  archiveReconcilerState.activeReconciler = undefined;

  await current.runner.stop();
  await current.store.close();
}

export async function pauseArchiveReconcilerForReset(): Promise<void> {
  if (!archiveReconcilerState.activeReconciler) return;

  const current = archiveReconcilerState.activeReconciler;
  archiveReconcilerState.activeReconciler = undefined;
  archiveReconcilerState.pausedForReset = true;

  await current.runner.stop();
  await current.store.close();
}

export function resumeArchiveReconcilerAfterReset(): void {
  if (!archiveReconcilerState.pausedForReset) return;

  archiveReconcilerState.pausedForReset = false;
  startArchiveReconciler();
}
