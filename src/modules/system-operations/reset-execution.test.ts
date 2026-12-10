import { describe, expect, it } from "vitest";
import {
  createResetHandler,
  createResumableResetExecutor,
  createWorkGate,
  MemoryResetGateway,
  MemoryResetStackAdapter,
} from "./index";
import { validResetRequest, validTestResetEnvironment } from "./reset-test-fixtures";

describe("resumable test stack reset coordinator", () => {
  it("AC-UMUM.03 executes quiescing, database, auth, storage, seeding, and verification in order and opens stack after verification", async () => {
    const workGate = createWorkGate();
    let observedMaintenanceDuringDatabase = false;
    let admissionDuringStorage: "admitted" | "paused" = "admitted";

    const adapter = new MemoryResetStackAdapter({
      workGate,
      onPhaseRun: async (phase) => {
        if (phase === "database") {
          observedMaintenanceDuringDatabase = adapter.state.maintenance;
        }

        if (phase === "storage") {
          admissionDuringStorage = await workGate.runWithPermit<"admitted" | "paused">(
            async () => "admitted",
            () => "paused",
          );
        }
      },
    });

    const handler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway: new MemoryResetGateway(),
      executeReset: createResumableResetExecutor(adapter),
    });

    const response = await handler(validResetRequest());

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "ready", seed: "qa" });
    expect(adapter.executedPhases).toEqual([
      "quiescing",
      "database",
      "auth",
      "storage",
      "seeding",
      "verification",
    ]);
    expect(observedMaintenanceDuringDatabase).toBe(true);
    expect(admissionDuringStorage).toBe("paused");
    expect(adapter.state).toEqual({
      stackId: "next-fkg-test-local",
      maintenance: false,
      seedProfile: null,
      phase: "idle",
    });
    expect(adapter.databaseDirty).toBe(false);
    expect([...adapter.bucketObjects]).toEqual([]);
    expect([...adapter.authUsers]).toEqual(["qa-admin"]);
    expect(adapter.seededProfiles).toEqual(["qa"]);
    expect(adapter.lockActive).toBe(false);
    await expect(
      workGate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("admitted");
  });

  it("AC-UMUM.03 rejects concurrent reset requests with 409 RESET_CONFLICT without disturbing active reset", async () => {
    const workGate = createWorkGate();

    let enteredDatabase!: () => void;

    const databaseReached = new Promise<void>((resolve) => {
      enteredDatabase = resolve;
    });

    let releaseDatabase!: () => void;

    const databaseGate = new Promise<void>((resolve) => {
      releaseDatabase = resolve;
    });

    const adapter = new MemoryResetStackAdapter({
      workGate,
      onPhaseRun: async (phase) => {
        if (phase === "database") {
          enteredDatabase();
          await databaseGate;
        }
      },
    });

    const handler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway: new MemoryResetGateway(),
      executeReset: createResumableResetExecutor(adapter),
    });

    const firstReset = handler(validResetRequest());
    await databaseReached;

    const concurrentResponse = await handler(validResetRequest());

    expect(concurrentResponse.status).toBe(409);
    expect(concurrentResponse.headers.get("cache-control")).toBe("no-store");
    await expect(concurrentResponse.json()).resolves.toMatchObject({
      error: { code: "RESET_CONFLICT" },
    });
    expect(adapter.state).toMatchObject({
      maintenance: true,
      seedProfile: "qa",
      phase: "database",
    });
    await expect(
      workGate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("paused");
    expect(adapter.lockActive).toBe(true);

    releaseDatabase();
    const firstResponse = await firstReset;

    expect(firstResponse.status).toBe(200);
    expect(adapter.lockActive).toBe(false);
    await expect(
      workGate.runWithPermit(
        async () => "admitted",
        () => "paused",
      ),
    ).resolves.toBe("admitted");
  });

  it("AC-UMUM.03 keeps maintenance active and records failed phase on partial failure across every phase", async () => {
    const phases = ["quiescing", "database", "auth", "storage", "seeding", "verification"] as const;

    for (const failingPhase of phases) {
      const workGate = createWorkGate();

      const adapter = new MemoryResetStackAdapter({
        workGate,
        failAtPhase: failingPhase,
      });

      const handler = createResetHandler({
        readConfig: () => validTestResetEnvironment(),
        gateway: new MemoryResetGateway(),
        executeReset: createResumableResetExecutor(adapter),
      });

      const response = await handler(validResetRequest());

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: {
          code: "DEPENDENCY_UNAVAILABLE",
          phase: failingPhase,
          message: expect.stringContaining("Ulangi reset dengan profil seed yang sama."),
        },
      });
      expect(adapter.state).toEqual({
        stackId: "next-fkg-test-local",
        maintenance: true,
        seedProfile: "qa",
        phase: failingPhase,
      });
      await expect(
        workGate.runWithPermit(
          async () => "admitted",
          () => "paused",
        ),
      ).resolves.toBe("paused");
      expect(adapter.lockActive).toBe(false);
    }
  });
});
