import { describe, expect, it } from "vitest";
import { createWorkGate } from "./work-gate";

describe("shared application work gate", () => {
  it("AC-UMUM.03 blocks new work during maintenance while preserving reentrant nested permits", async () => {
    const gate = createWorkGate();

    expect(gate.isPaused()).toBe(false);
    expect(gate.activePermitCount()).toBe(0);

    const completed = await gate.runWithPermit(
      async () => {
        expect(gate.activePermitCount()).toBe(1);
        gate.beginMaintenance();
        expect(gate.isPaused()).toBe(true);

        const nested = await gate.runWithPermit(
          async () => {
            expect(gate.activePermitCount()).toBe(1);

            return "nested-ok";
          },
          () => "nested-paused",
        );

        expect(nested).toBe("nested-ok");

        return "outer-ok";
      },
      () => "outer-paused",
    );

    expect(completed).toBe("outer-ok");
    expect(gate.activePermitCount()).toBe(0);

    const rejected = await gate.runWithPermit(
      async () => "should-not-run",
      () => "paused",
    );

    expect(rejected).toBe("paused");

    gate.endMaintenance();
    expect(gate.isPaused()).toBe(false);

    const resumed = await gate.runWithPermit(
      async () => "resumed-ok",
      () => "paused",
    );

    expect(resumed).toBe("resumed-ok");
  });

  it("AC-UMUM.03 waits for active and detached permits to drain and fails closed on drain timeout", async () => {
    const gate = createWorkGate();

    let releaseWork!: () => void;

    const workBlocked = new Promise<void>((resolve) => {
      releaseWork = resolve;
    });

    let workStarted!: () => void;

    const startedSignal = new Promise<void>((resolve) => {
      workStarted = resolve;
    });

    const inFlightWork = gate.runWithPermit(
      async () => {
        workStarted();
        await workBlocked;

        return "done";
      },
      () => "paused",
    );

    await startedSignal;
    const streamPermit = await gate.acquireDetachedPermit();

    expect(streamPermit).not.toBeNull();
    expect(gate.activePermitCount()).toBe(2);

    gate.beginMaintenance();
    expect(await gate.acquireDetachedPermit()).toBeNull();

    let drained = false;

    const drainPromise = gate.waitForDrain(2_000).then((result) => {
      drained = result;

      return result;
    });

    await Promise.resolve();
    expect(drained).toBe(false);

    streamPermit?.release();
    streamPermit?.release();
    expect(gate.activePermitCount()).toBe(1);
    expect(drained).toBe(false);

    releaseWork();
    await expect(inFlightWork).resolves.toBe("done");
    expect(gate.activePermitCount()).toBe(0);
    await expect(drainPromise).resolves.toBe(true);
    expect(drained).toBe(true);

    gate.endMaintenance();

    const stuckPermit = await gate.acquireDetachedPermit();
    expect(stuckPermit).not.toBeNull();

    gate.beginMaintenance();
    await expect(gate.waitForDrain(25)).resolves.toBe(false);
    expect(gate.isPaused()).toBe(true);
    stuckPermit?.release();
    expect(gate.activePermitCount()).toBe(0);
  });

  it("AC-UMUM.03 checks persisted maintenance fail-closed without racing concurrent quiesce", async () => {
    let persistedMaintenance = true;
    let throwCheck = false;

    const gate = createWorkGate({
      isPersistedMaintenance: async () => {
        if (throwCheck) {
          throw new Error("control db unavailable");
        }

        return persistedMaintenance;
      },
    });

    await expect(
      gate.runWithPermit(
        async () => "ran",
        () => "paused",
      ),
    ).resolves.toBe("paused");
    expect(gate.activePermitCount()).toBe(0);

    persistedMaintenance = false;
    throwCheck = true;

    await expect(gate.acquireDetachedPermit()).resolves.toBeNull();
    expect(gate.activePermitCount()).toBe(0);

    throwCheck = false;

    let resolveCheck!: (value: boolean) => void;

    const racingGate = createWorkGate({
      isPersistedMaintenance: () =>
        new Promise<boolean>((resolve) => {
          resolveCheck = resolve;
        }),
    });

    const pendingWork = racingGate.runWithPermit(
      async () => "should-not-run",
      () => "paused",
    );

    await Promise.resolve();
    racingGate.beginMaintenance();
    resolveCheck(false);

    await expect(pendingWork).resolves.toBe("paused");
    expect(racingGate.activePermitCount()).toBe(0);
  });
});
