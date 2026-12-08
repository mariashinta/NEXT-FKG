import type {
  ArchiveObjectStore,
  ArchiveReconciliationPolicy,
  ArchiveReconciliationStore,
  ArchiveReconciliationSummary,
  UUID,
} from "./types";

type OrphanOutcome = "cleaned" | "deferred" | "skipped";

async function processLockedOrphanCleanup(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  requestId: UUID,
  now: Date,
  policy: ArchiveReconciliationPolicy,
): Promise<OrphanOutcome> {
  const operation = await store.loadOperation(requestId);

  if (
    !operation ||
    operation.operation !== "upload" ||
    operation.state !== "failed" ||
    operation.nextAttemptAt === null ||
    operation.nextAttemptAt.getTime() > now.getTime()
  ) {
    return "skipped";
  }

  if (await store.hasReferencedEntry(operation.objectKey)) {
    await store.scheduleOrphanRecheck(operation.id, null);

    return "skipped";
  }

  try {
    await objectStore.delete(operation.objectKey);
  } catch {
    const nextAttemptAt = new Date(now.getTime() + policy.baseRetryDelayMs);
    await store.scheduleOrphanRecheck(operation.id, nextAttemptAt);

    return "deferred";
  }

  const graceDeadlineMs = operation.updatedAt.getTime() + policy.latePutGraceMs;

  if (now.getTime() < graceDeadlineMs) {
    await store.scheduleOrphanRecheck(operation.id, new Date(graceDeadlineMs));

    return "deferred";
  }

  await store.scheduleOrphanRecheck(operation.id, null);

  return "cleaned";
}

export async function reconcileOrphanBatch(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  nowProvider: () => Date,
  policy: ArchiveReconciliationPolicy,
  summary: ArchiveReconciliationSummary,
): Promise<void> {
  const orphanIds = await store.listDueOrphanCleanupIds(nowProvider(), policy.batchSize);

  for (const requestId of orphanIds) {
    const locked = await store.tryWithOperationLock(requestId, () =>
      processLockedOrphanCleanup(store, objectStore, requestId, nowProvider(), policy),
    );

    if (!locked.acquired) {
      summary.skippedLocked += 1;
      continue;
    }

    if (locked.value === "cleaned") summary.orphansCleaned += 1;
    else if (locked.value === "deferred") summary.orphansDeferred += 1;
  }
}
