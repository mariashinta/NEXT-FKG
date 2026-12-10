import { describe, expect, it } from "vitest";
import { createWorkGate } from "./work-gate";

describe("shared application work gate", () => {
  it("AC-UMUM.03 blocks new work during maintenance while preserving reentrant nested permits", async () => {
    const gate = createWorkGate();

    await expect(
      gate.runWithPermit(
        async () => "initial-ok",
        () => "paused",
      ),
    ).resolves.toBe("initial-ok");

    let drainWhileActive = true;

    const completed = await gate.runWithPermit(
      async () => {
        gate.beginMaintenance();
        drainWhileActive = await gate.waitForDrain(15);

        const concurrentWhilePaused = await createWorkGate({
          isPersistedMaintenance: async () => true,
        }).runWithPermit(
          async () => "should-not-run",
          () => "persisted-paused",
        );

        expect(concurrentWhilePaused).toBe("persisted-paused");

        const nested = await gate.runWithPermit(
          async () => "nested-ok",
          () => "nested-paused",
        );

        expect(nested).toBe("nested-ok");

        return "outer-ok";
      },
      () => "outer-paused",
    );

    expect(drainWhileActive).toBe(false);
    expect(completed).toBe("outer-ok");
    await expect(gate.waitForDrain(25)).resolves.toBe(true);

    const rejected = await gate.runWithPermit(
      async () => "should-not-run",
      () => "paused",
    );

    expect(rejected).toBe("paused");

    gate.endMaintenance();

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
    await expect(gate.waitForDrain(20)).resolves.toBe(false);
    expect(drained).toBe(false);

    releaseWork();
    await expect(inFlightWork).resolves.toBe("done");
    await expect(drainPromise).resolves.toBe(true);
    expect(drained).toBe(true);

    gate.endMaintenance();

    const stuckPermit = await gate.acquireDetachedPermit();
    expect(stuckPermit).not.toBeNull();

    gate.beginMaintenance();
    await expect(gate.waitForDrain(25)).resolves.toBe(false);
    await expect(
      gate.runWithPermit(
        async () => "should-not-run",
        () => "paused",
      ),
    ).resolves.toBe("paused");
    stuckPermit?.release();
    await expect(gate.waitForDrain(25)).resolves.toBe(true);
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
    await expect(gate.waitForDrain(25)).resolves.toBe(true);

    persistedMaintenance = false;
    throwCheck = true;

    await expect(gate.acquireDetachedPermit()).resolves.toBeNull();
    await expect(gate.waitForDrain(25)).resolves.toBe(true);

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
    await expect(racingGate.waitForDrain(25)).resolves.toBe(true);
  });
});
