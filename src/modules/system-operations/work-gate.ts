import { AsyncLocalStorage } from "node:async_hooks";

export type WorkPermit = {
  release: () => void;
};

export type WorkGateOptions = {
  isPersistedMaintenance?: () => Promise<boolean>;
};

export type WorkGate = {
  isPaused: () => boolean;
  activePermitCount: () => number;
  runWithPermit: <ResultValue>(
    work: () => Promise<ResultValue>,
    onPaused: () => ResultValue | Promise<ResultValue>,
  ) => Promise<ResultValue>;
  acquireDetachedPermit: () => Promise<WorkPermit | null>;
  beginMaintenance: () => void;
  waitForDrain: (timeoutMs: number) => Promise<boolean>;
  endMaintenance: () => void;
};

export function createWorkGate(options?: WorkGateOptions): WorkGate {
  const permitContext = new AsyncLocalStorage<boolean>();
  const drainWaiters = new Set<() => void>();
  let paused = false;
  let activePermits = 0;

  function releasePermit(): void {
    activePermits = Math.max(0, activePermits - 1);

    if (activePermits > 0) return;

    for (const notify of drainWaiters) {
      notify();
    }

    drainWaiters.clear();
  }

  function createSingleUsePermit(): WorkPermit {
    let released = false;

    return {
      release: () => {
        if (released) return;

        released = true;
        releasePermit();
      },
    };
  }

  async function isBlockedByPersistedState(): Promise<boolean> {
    if (!options?.isPersistedMaintenance) return false;

    try {
      return await options.isPersistedMaintenance();
    } catch {
      return true;
    }
  }

  async function acquireDetachedPermit(): Promise<WorkPermit | null> {
    if (paused) return null;

    activePermits += 1;
    const permit = createSingleUsePermit();
    const persistedMaintenance = await isBlockedByPersistedState();

    if (paused || persistedMaintenance) {
      permit.release();

      return null;
    }

    return permit;
  }

  function waitForDrain(timeoutMs: number): Promise<boolean> {
    if (activePermits === 0) return Promise.resolve(true);

    return new Promise((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;

      const onDrain = () => {
        if (settled) return;

        settled = true;

        if (timer) clearTimeout(timer);

        resolve(true);
      };

      drainWaiters.add(onDrain);

      timer = setTimeout(() => {
        if (settled) return;

        settled = true;
        drainWaiters.delete(onDrain);
        resolve(false);
      }, timeoutMs);

      timer.unref?.();
    });
  }

  return {
    isPaused: () => paused,
    activePermitCount: () => activePermits,
    async runWithPermit<ResultValue>(
      work: () => Promise<ResultValue>,
      onPaused: () => ResultValue | Promise<ResultValue>,
    ): Promise<ResultValue> {
      if (permitContext.getStore()) {
        return work();
      }

      const permit = await acquireDetachedPermit();

      if (!permit) {
        return onPaused();
      }

      try {
        return await permitContext.run(true, work);
      } finally {
        permit.release();
      }
    },
    acquireDetachedPermit,
    beginMaintenance: () => {
      paused = true;
    },
    waitForDrain,
    endMaintenance: () => {
      paused = false;
    },
  };
}
