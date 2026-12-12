import type { UUID } from "./types";

export type MemoryArchiveOperationLocks = {
  has(requestId: UUID): boolean;
  withLock<T>(requestId: UUID, work: () => Promise<T>): Promise<T>;
};

export function createMemoryArchiveOperationLocks(): MemoryArchiveOperationLocks {
  const locks = new Map<UUID, Promise<void>>();

  return {
    has(requestId) {
      return locks.has(requestId);
    },
    async withLock<T>(requestId: UUID, work: () => Promise<T>): Promise<T> {
      const previous = locks.get(requestId) ?? Promise.resolve();
      let releaseLock: () => void = () => {};

      const current = new Promise<void>((resolve) => {
        releaseLock = resolve;
      });

      const tail = previous.then(() => current);

      locks.set(requestId, tail);
      await previous;

      try {
        return await work();
      } finally {
        releaseLock();

        if (locks.get(requestId) === tail) {
          locks.delete(requestId);
        }
      }
    },
  };
}
