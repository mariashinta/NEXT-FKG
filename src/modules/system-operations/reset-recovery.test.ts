import { describe, expect, it } from "vitest";
import {
  createResetHandler,
  createResumableResetExecutor,
  createWorkGate,
  MemoryResetGateway,
  MemoryResetStackAdapter,
} from "./index";
import { validResetRequest, validTestResetEnvironment } from "./reset-test-fixtures";

describe("resumable test stack reset recovery and conflicts", () => {
  it("AC-UMUM.03 resumes from the persisted failed phase on retry with the same seed without re-running completed phases", async () => {
    const firstGate = createWorkGate();

    const firstAdapter = new MemoryResetStackAdapter({
      workGate: firstGate,
      failAtPhase: "storage",
    });

    const firstHandler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway: new MemoryResetGateway(),
      executeReset: createResumableResetExecutor(firstAdapter),
    });

    const failedResponse = await firstHandler(validResetRequest());

    expect(failedResponse.status).toBe(503);
    expect(firstAdapter.state).toEqual({
      stackId: "next-fkg-test-local",
      maintenance: true,
      seedProfile: "qa",
      phase: "storage",
    });
    expect(firstAdapter.executedPhases).toEqual(["quiescing", "database", "auth", "storage"]);

    // Simulate recovery in a fresh server instance sharing persisted control state.
    const restartedGate = createWorkGate();

    const restartedAdapter = new MemoryResetStackAdapter({
      workGate: restartedGate,
      initialState: { ...firstAdapter.state },
    });

    restartedAdapter.databaseDirty = false;
    restartedAdapter.authUsers.clear();

    const retryHandler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway: new MemoryResetGateway(),
      executeReset: createResumableResetExecutor(restartedAdapter),
    });

    const recoveredResponse = await retryHandler(validResetRequest());

    expect(recoveredResponse.status).toBe(200);
    expect(await recoveredResponse.json()).toEqual({ status: "ready", seed: "qa" });
    expect(restartedAdapter.executedPhases).toEqual(["storage", "seeding", "verification"]);
    expect(restartedAdapter.state).toEqual({
      stackId: "next-fkg-test-local",
      maintenance: false,
      seedProfile: null,
      phase: "idle",
    });
    await expect(
      restartedGate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("admitted");
  });

  it("AC-UMUM.03 rejects conflicting seed retries and out-of-order states with 409 RESET_CONFLICT", async () => {
    const workGate = createWorkGate();
    workGate.beginMaintenance();

    const adapter = new MemoryResetStackAdapter({
      workGate,
      initialState: {
        maintenance: true,
        seedProfile: "qa",
        phase: "storage",
      },
    });

    const handler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway: new MemoryResetGateway(),
      executeReset: createResumableResetExecutor(adapter),
    });

    const wrongSeedResponse = await handler(
      validResetRequest(undefined, { body: JSON.stringify({ seed: "dev" }) }),
    );

    expect(wrongSeedResponse.status).toBe(409);
    expect(wrongSeedResponse.headers.get("cache-control")).toBe("no-store");
    await expect(wrongSeedResponse.json()).resolves.toMatchObject({
      error: { code: "RESET_CONFLICT" },
    });
    expect(adapter.state).toEqual({
      stackId: "next-fkg-test-local",
      maintenance: true,
      seedProfile: "qa",
      phase: "storage",
    });
    expect(adapter.executedPhases).toEqual([]);
    await expect(
      workGate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("paused");

    const invalidCases = [
      { maintenance: false, seedProfile: "qa" as const, phase: "storage" as const },
      { maintenance: true, seedProfile: null, phase: "storage" as const },
    ];

    for (const initialState of invalidCases) {
      const corruptAdapter = new MemoryResetStackAdapter({ initialState });

      const corruptHandler = createResetHandler({
        readConfig: () => validTestResetEnvironment(),
        gateway: new MemoryResetGateway(),
        executeReset: createResumableResetExecutor(corruptAdapter),
      });

      const response = await corruptHandler(validResetRequest());

      expect(response.status).toBe(409);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "RESET_CONFLICT" },
      });
      expect(corruptAdapter.executedPhases).toEqual([]);
    }
  });

  it("AC-UMUM.03 fails quiescing with 503 when an active permit fails to drain and succeeds on retry after release", async () => {
    const workGate = createWorkGate();
    const stuckPermit = await workGate.acquireDetachedPermit();

    expect(stuckPermit).not.toBeNull();

    const adapter = new MemoryResetStackAdapter({
      workGate,
      drainTimeoutMs: 25,
    });

    const handler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway: new MemoryResetGateway(),
      executeReset: createResumableResetExecutor(adapter),
    });

    const timedOutResponse = await handler(validResetRequest());

    expect(timedOutResponse.status).toBe(503);
    await expect(timedOutResponse.json()).resolves.toMatchObject({
      error: { code: "DEPENDENCY_UNAVAILABLE", phase: "quiescing" },
    });
    expect(adapter.state).toEqual({
      stackId: "next-fkg-test-local",
      maintenance: true,
      seedProfile: "qa",
      phase: "quiescing",
    });
    await expect(
      workGate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("paused");

    stuckPermit?.release();

    const retryResponse = await handler(validResetRequest());

    expect(retryResponse.status).toBe(200);
    expect(await retryResponse.json()).toEqual({ status: "ready", seed: "qa" });
    expect(adapter.state).toEqual({
      stackId: "next-fkg-test-local",
      maintenance: false,
      seedProfile: null,
      phase: "idle",
    });
    await expect(
      workGate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("admitted");
  });
});
