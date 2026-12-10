import { reconcileArchiveOperations, type ArchiveReconciliationOptions } from "./reconciliation";
import type {
  ArchiveObjectStore,
  ArchiveReconciliationStore,
  ArchiveReconciliationSummary,
} from "./types";

const defaultPollIntervalMs = 15_000;

export type ArchiveReconcilerRunnerOptions = ArchiveReconciliationOptions & {
  intervalMs?: number;
  canRun?: () => boolean | Promise<boolean>;
  runSweep?: <ResultValue>(sweep: () => Promise<ResultValue>) => Promise<ResultValue | null>;
  onError?: (code: string) => void;
};

export type ArchiveReconcilerRunner = {
  reconcileOnce(): Promise<ArchiveReconciliationSummary | null>;
  start(): void;
  stop(): Promise<void>;
};

export function createArchiveReconcilerRunner(
  store: ArchiveReconciliationStore,
  objectStore: ArchiveObjectStore,
  options: ArchiveReconcilerRunnerOptions = {},
): ArchiveReconcilerRunner {
  const intervalMs = options.intervalMs ?? defaultPollIntervalMs;
  let running = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeSweep: Promise<ArchiveReconciliationSummary | null> | null = null;

  const reconcileOnce = async (): Promise<ArchiveReconciliationSummary | null> => {
    if (activeSweep) return activeSweep;

    const execute = async (): Promise<ArchiveReconciliationSummary | null> => {
      if (options.canRun && !(await options.canRun())) {
        return null;
      }

      const run = () =>
        reconcileArchiveOperations(store, objectStore, {
          now: options.now,
          policy: options.policy,
        });

      return options.runSweep ? options.runSweep(run) : run();
    };

    activeSweep = execute().finally(() => {
      activeSweep = null;
    });

    return activeSweep;
  };

  const scheduleNext = (delayMs: number): void => {
    if (!running) return;

    timer = setTimeout(() => {
      timer = undefined;

      void reconcileOnce()
        .catch(() => {
          options.onError?.("RECONCILIATION_SWEEP_FAILED");
        })
        .finally(() => {
          if (running) scheduleNext(intervalMs);
        });
    }, delayMs);

    timer.unref?.();
  };

  return {
    reconcileOnce,
    start(): void {
      if (running) return;

      running = true;
      scheduleNext(0);
    },
    async stop(): Promise<void> {
      running = false;

      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }

      if (activeSweep) {
        try {
          await activeSweep;
        } catch {
          // Allow clean shutdown even when an in-flight sweep encountered a dependency error.
        }
      }
    },
  };
}
