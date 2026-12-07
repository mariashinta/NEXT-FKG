import { reconcileOrphanBatch } from "./reconciliation-orphans";
import { ArchiveObjectStoreError } from "./repository";
import type {
  ArchiveObjectStore,
  ArchiveReconciliationPolicy,
  ArchiveReconciliationStore,
  ArchiveReconciliationSummary,
  ReconcilableOperation,
  UUID,
} from "./types";

export const defaultArchiveReconciliationPolicy: ArchiveReconciliationPolicy = {
  baseRetryDelayMs: 30_000,
  maxRetryDelayMs: 960_000,
  maxPendingDurationMs: 3_600_000,
  latePutGraceMs: 120_000,
  batchSize: 50,
};

export type ArchiveReconciliationOptions = {
  now?: () => Date;
  policy?: Partial<ArchiveReconciliationPolicy>;
};

type PendingOutcome = "succeeded" | "rescheduled" | "failed" | "skipped";

function mergePolicy(
  overrides?: Partial<ArchiveReconciliationPolicy>,
): ArchiveReconciliationPolicy {
  if (!overrides) return { ...defaultArchiveReconciliationPolicy };

  return {
    ...defaultArchiveReconciliationPolicy,
    ...overrides,
  };
}

function isTransientCode(code: string): boolean {
  return code === "TIMEOUT" || code === "AMBIGUOUS";
}

function computeNextRetryDelayMs(
  operation: ReconcilableOperation,
  policy: ArchiveReconciliationPolicy,
): number {
  if (!operation.nextAttemptAt) {
    return policy.baseRetryDelayMs;
  }

  const previousDelayMs = operation.nextAttemptAt.getTime() - operation.updatedAt.getTime();

  if (previousDelayMs <= 0) {
    return policy.baseRetryDelayMs;
  }

  const effectivePrevious = Math.max(policy.baseRetryDelayMs, previousDelayMs);

  return Math.min(policy.maxRetryDelayMs, effectivePrevious * 2);
}

function hasPendingWindowExpired(
  operation: ReconcilableOperation,
  now: Date,
  policy: ArchiveReconciliationPolicy,
): boolean {
  return now.getTime() - operation.createdAt.getTime() >= policy.maxPendingDurationMs;
}

async function handleTransientPendingFailure(
  store: ArchiveReconciliationStore,
  operation: ReconcilableOperation,
  errorCode: string,
  now: Date,
  policy: ArchiveReconciliationPolicy,
): Promise<PendingOutcome> {
  if (hasPendingWindowExpired(operation, now, policy)) {
    const failedNextAttempt = operation.operation === "upload" ? now : null;
    await store.markOperationFailed(operation.id, "STORAGE_UNAVAILABLE", failedNextAttempt, now);

    return "failed";
  }

  const delayMs = computeNextRetryDelayMs(operation, policy);
  const deadlineMs = operation.createdAt.getTime() + policy.maxPendingDurationMs;
  const nextAttemptAt = new Date(Math.min(now.getTime() + delayMs, deadlineMs));
  await store.reschedulePending(operation.id, errorCode, nextAttemptAt, now);

  return "rescheduled";
}

async function reconcilePendingUpload(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  operation: ReconcilableOperation,
  now: Date,
  policy: ArchiveReconciliationPolicy,
): Promise<PendingOutcome> {
  let metadata;

  try {
    metadata = await objectStore.head(operation.objectKey);
  } catch (error) {
    const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

    if (isTransientCode(code)) {
      return handleTransientPendingFailure(store, operation, code, now, policy);
    }

    await store.markOperationFailed(operation.id, "STORAGE_UNAVAILABLE", now, now);

    return "failed";
  }

  if (metadata === null) {
    return handleTransientPendingFailure(
      store,
      operation,
      operation.lastErrorCode ?? "OBJECT_NOT_FOUND",
      now,
      policy,
    );
  }

  if (
    metadata.sizeBytes === operation.sizeBytes &&
    metadata.contentSha256 === operation.contentSha256
  ) {
    await store.commitUploadSuccess(operation.id, now);

    return "succeeded";
  }

  await store.markOperationFailed(operation.id, "STORAGE_UNAVAILABLE", now, now);

  return "failed";
}

async function reconcilePendingDelete(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  operation: ReconcilableOperation,
  now: Date,
  policy: ArchiveReconciliationPolicy,
): Promise<PendingOutcome> {
  let metadata;

  try {
    metadata = await objectStore.head(operation.objectKey);
  } catch (error) {
    const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

    if (isTransientCode(code)) {
      return handleTransientPendingFailure(store, operation, code, now, policy);
    }

    await store.markOperationFailed(operation.id, "STORAGE_UNAVAILABLE", null, now);

    return "failed";
  }

  if (metadata === null) {
    await store.commitDeleteSuccess(operation.id, now);

    return "succeeded";
  }

  try {
    await objectStore.delete(operation.objectKey);
  } catch (error) {
    const code = error instanceof ArchiveObjectStoreError ? error.code : "STORAGE_UNAVAILABLE";

    if (isTransientCode(code)) {
      return handleTransientPendingFailure(store, operation, code, now, policy);
    }

    await store.markOperationFailed(operation.id, "STORAGE_UNAVAILABLE", null, now);

    return "failed";
  }

  await store.commitDeleteSuccess(operation.id, now);

  return "succeeded";
}

async function processLockedPendingOperation(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  requestId: UUID,
  now: Date,
  policy: ArchiveReconciliationPolicy,
): Promise<PendingOutcome> {
  const operation = await store.loadOperation(requestId);

  if (!operation || operation.state !== "pending") {
    return "skipped";
  }

  if (operation.operation === "upload") {
    return reconcilePendingUpload(store, objectStore, operation, now, policy);
  }

  return reconcilePendingDelete(store, objectStore, operation, now, policy);
}

async function reconcilePendingBatch(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  nowProvider: () => Date,
  policy: ArchiveReconciliationPolicy,
  summary: ArchiveReconciliationSummary,
): Promise<void> {
  const pendingIds = await store.listDuePendingOperationIds(nowProvider(), policy.batchSize);

  for (const requestId of pendingIds) {
    const locked = await store.tryWithOperationLock(requestId, () =>
      processLockedPendingOperation(store, objectStore, requestId, nowProvider(), policy),
    );

    if (!locked.acquired) {
      summary.skippedLocked += 1;
      continue;
    }

    if (locked.value === "skipped") continue;

    summary.pendingProcessed += 1;

    if (locked.value === "succeeded") summary.succeeded += 1;
    else if (locked.value === "rescheduled") summary.rescheduled += 1;
    else summary.failed += 1;
  }
}

export async function reconcileArchiveOperations(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  options: ArchiveReconciliationOptions = {},
): Promise<ArchiveReconciliationSummary> {
  const nowProvider = options.now ?? (() => new Date());
  const policy = mergePolicy(options.policy);

  const summary: ArchiveReconciliationSummary = {
    pendingProcessed: 0,
    succeeded: 0,
    rescheduled: 0,
    failed: 0,
    orphansCleaned: 0,
    orphansDeferred: 0,
    skippedLocked: 0,
  };

  await reconcilePendingBatch(store, objectStore, nowProvider, policy, summary);
  await reconcileOrphanBatch(store, objectStore, nowProvider, policy, summary);

  return summary;
}
