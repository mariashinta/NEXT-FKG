import { performance } from "node:perf_hooks";

export type TimingSample = {
  name: string;
  thresholdMs: number;
  durationsMs: number[];
  errorMessages: string[];
};

export type TimingSummary = {
  name: string;
  thresholdMs: number;
  sampleCount: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
  errorRate: number;
  errorMessages: string[];
};

export type MeasureOperationOptions = {
  name: string;
  thresholdMs: number;
  iterations: number;
  warmupIterations?: number;
  operation: (iteration: number) => Promise<void>;
};

export type StagedTimingSummary = {
  render: TimingSummary;
  transfer: TimingSummary;
  total: TimingSummary;
};

export type MeasureStagedOperationOptions = {
  name: string;
  thresholdMs: number;
  iterations: number;
  warmupIterations?: number;
  operation: (iteration: number) => Promise<{ renderMs: number; transferMs: number }>;
};

export type MeasureConcurrentOptions = {
  name: string;
  thresholdMs: number;
  userCount: number;
  operation: (userIndex: number) => Promise<void>;
};

function percentile(sortedDurations: number[], fraction: number): number {
  if (sortedDurations.length === 0) return 0;

  const index = Math.max(0, Math.ceil(sortedDurations.length * fraction) - 1);

  return sortedDurations[index] ?? 0;
}

export function summarizeTiming(sample: TimingSample): TimingSummary {
  const sortedDurations = [...sample.durationsMs].sort((left, right) => left - right);
  const sampleCount = sortedDurations.length + sample.errorMessages.length;
  const errorRate = sampleCount === 0 ? 0 : sample.errorMessages.length / sampleCount;

  return {
    name: sample.name,
    thresholdMs: sample.thresholdMs,
    sampleCount,
    p50Ms: percentile(sortedDurations, 0.5),
    p95Ms: percentile(sortedDurations, 0.95),
    maxMs: sortedDurations.at(-1) ?? 0,
    errorRate,
    errorMessages: sample.errorMessages,
  };
}

export async function measureOperation({
  name,
  thresholdMs,
  iterations,
  warmupIterations = 0,
  operation,
}: MeasureOperationOptions): Promise<TimingSummary> {
  for (let warmup = 0; warmup < warmupIterations; warmup += 1) {
    await operation(warmup);
  }

  const sample: TimingSample = {
    name,
    thresholdMs,
    durationsMs: [],
    errorMessages: [],
  };

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const startedAt = performance.now();

    try {
      await operation(iteration);
      sample.durationsMs.push(performance.now() - startedAt);
    } catch (error) {
      sample.errorMessages.push(error instanceof Error ? error.message : String(error));
    }
  }

  return summarizeTiming(sample);
}

export async function measureStagedOperation({
  name,
  thresholdMs,
  iterations,
  warmupIterations = 0,
  operation,
}: MeasureStagedOperationOptions): Promise<StagedTimingSummary> {
  for (let warmup = 0; warmup < warmupIterations; warmup += 1) {
    await operation(warmup);
  }

  const renderDurations: number[] = [];
  const transferDurations: number[] = [];
  const totalDurations: number[] = [];
  const errorMessages: string[] = [];

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    try {
      const { renderMs, transferMs } = await operation(iteration);
      renderDurations.push(renderMs);
      transferDurations.push(transferMs);
      totalDurations.push(renderMs + transferMs);
    } catch (error) {
      errorMessages.push(error instanceof Error ? error.message : String(error));
    }
  }

  const summarize = (stage: string, durationsMs: number[]): TimingSummary =>
    summarizeTiming({
      name: `${name} ${stage}`,
      thresholdMs,
      durationsMs,
      errorMessages,
    });

  return {
    render: summarize("render", renderDurations),
    transfer: summarize("transfer", transferDurations),
    total: summarize("total", totalDurations),
  };
}

export async function measureConcurrentOperations({
  name,
  thresholdMs,
  userCount,
  operation,
}: MeasureConcurrentOptions): Promise<TimingSummary> {
  const durationsMs: number[] = [];
  const errorMessages: string[] = [];

  await Promise.all(
    Array.from({ length: userCount }, (_, userIndex) =>
      (async () => {
        const startedAt = performance.now();

        try {
          await operation(userIndex);
          durationsMs.push(performance.now() - startedAt);
        } catch (error) {
          errorMessages.push(error instanceof Error ? error.message : String(error));
        }
      })(),
    ),
  );

  return summarizeTiming({ name, thresholdMs, durationsMs, errorMessages });
}

export function formatTimingSummary(summary: TimingSummary): string {
  return [
    summary.name,
    `samples=${summary.sampleCount}`,
    `p50=${summary.p50Ms.toFixed(1)}ms`,
    `p95=${summary.p95Ms.toFixed(1)}ms`,
    `max=${summary.maxMs.toFixed(1)}ms`,
    `errorRate=${(summary.errorRate * 100).toFixed(1)}%`,
    `target=${summary.thresholdMs}ms`,
  ].join(" ");
}

export function assertTimingTarget(summary: TimingSummary): void {
  const details = formatTimingSummary(summary);

  if (summary.errorMessages.length > 0) {
    throw new Error(`${details}\nErrors: ${summary.errorMessages.slice(0, 3).join(" | ")}`);
  }

  if (summary.maxMs > summary.thresholdMs) {
    throw new Error(`${details}\nThe maximum duration exceeds the AC-UMUM.04 target.`);
  }
}

export function assertNoErrors(summary: TimingSummary): void {
  if (summary.errorMessages.length === 0) return;

  throw new Error(
    `${formatTimingSummary(summary)}\nErrors: ${summary.errorMessages.slice(0, 3).join(" | ")}`,
  );
}

export function printTimingSummaries(summaries: TimingSummary[]): void {
  for (const summary of summaries) {
    console.log(`[AC-UMUM.04] ${formatTimingSummary(summary)}`);
  }
}
