export type FixtureLoader<T> = {
  load(): T;
  reset(): void;
};

export function createFixtureLoader<T>(baseline: T): FixtureLoader<T> {
  let current = structuredClone(baseline);

  return {
    load: () => structuredClone(current),
    reset: () => {
      current = structuredClone(baseline);
    },
  };
}
