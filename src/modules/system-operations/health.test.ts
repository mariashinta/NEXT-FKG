import { describe, expect, it } from "vitest";
import {
  createHealthHandler,
  createSystemOperationsService,
  MemoryHealthRepository,
} from "./index";

describe("system health handler", () => {
  it("AC-UMUM.03 returns unavailable without exposing probe failures", async () => {
    const handler = createHealthHandler(new MemoryHealthRepository("supabaseAuth"));

    const response = await handler(new Request("http://127.0.0.1:3000/health"));
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload).toMatchObject({
      status: "unavailable",
      dependencies: { postgres: "ok", supabaseAuth: "unavailable", seaweedfs: "ok" },
    });
    expect(JSON.stringify(payload)).not.toContain("Synthetic health probe failure.");
  });

  it("SEC-09 rejects non-loopback request hosts and forwarded hosts without running probes", async () => {
    let probeCalls = 0;

    const handler = createHealthHandler({
      async postgres() {
        probeCalls += 1;
      },
      async supabaseAuth() {
        probeCalls += 1;
      },
      async seaweedfs() {
        probeCalls += 1;
      },
    });

    const cases = [
      new Request("http://internal.example:3000/health"),
      new Request("http://127.0.0.1:3000/health", { headers: { host: "evil.example:3000" } }),
      new Request("http://127.0.0.1:3000/health", {
        headers: { "x-forwarded-host": "evil.example" },
      }),
    ];

    for (const request of cases) {
      const response = await handler(request);

      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.text()).toBe("");
    }

    expect(probeCalls).toBe(0);
  });

  it("AC-UMUM.03 probes dependencies in parallel and marks only a timed-out probe unavailable", async () => {
    let postgresAborted = false;

    const handler = createHealthHandler(
      {
        postgres(signal) {
          return new Promise((resolve) => {
            const timer = setTimeout(resolve, 400);

            signal?.addEventListener(
              "abort",
              () => {
                postgresAborted = true;
                clearTimeout(timer);
                resolve();
              },
              { once: true },
            );
          });
        },
        supabaseAuth() {
          return new Promise((resolve) => setTimeout(resolve, 20));
        },
        seaweedfs() {
          return new Promise((resolve) => setTimeout(resolve, 20));
        },
      },
      { probeTimeoutMs: 30 },
    );

    const startedAt = Date.now();
    const response = await handler(new Request("http://127.0.0.1:3000/health"));
    const elapsedMs = Date.now() - startedAt;
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(postgresAborted).toBe(true);
    expect(elapsedMs).toBeLessThan(200);
    expect(payload).toEqual({
      status: "unavailable",
      dependencies: { postgres: "unavailable", supabaseAuth: "ok", seaweedfs: "ok" },
    });
  });

  it("AC-UMUM.03 reports maintenance 503 with reason while dependencies are healthy and fails closed when maintenance state cannot be read", async () => {
    const maintenanceRepo = new MemoryHealthRepository({ maintenance: true });

    const maintenanceResponse = await createHealthHandler(maintenanceRepo)(
      new Request("http://127.0.0.1:3000/health"),
    );

    expect(maintenanceResponse.status).toBe(503);
    expect(maintenanceResponse.headers.get("cache-control")).toBe("no-store");
    expect(await maintenanceResponse.json()).toEqual({
      status: "unavailable",
      reason: "maintenance",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });

    maintenanceRepo.setMaintenance(false);

    const recoveredResponse = await createHealthHandler(maintenanceRepo)(
      new Request("http://127.0.0.1:3000/health"),
    );

    expect(recoveredResponse.status).toBe(200);
    expect(await recoveredResponse.json()).toEqual({
      status: "ok",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });

    const failingControlResponse = await createHealthHandler(
      new MemoryHealthRepository({ maintenanceFailure: true }),
    )(new Request("http://127.0.0.1:3000/health"));

    const failingControlPayload = await failingControlResponse.json();

    expect(failingControlResponse.status).toBe(503);
    expect(failingControlPayload).toEqual({
      status: "unavailable",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });
    expect(JSON.stringify(failingControlPayload)).not.toContain("Synthetic reset control failure.");
  });

  it("AC-DASH-001.03 AC-UMUM.03 verifies post-reset readiness from dependency and maintenance probes", async () => {
    const repository = new MemoryHealthRepository({
      failingDependencies: ["seaweedfs"],
      maintenance: true,
    });

    const service = createSystemOperationsService(repository);

    const blocked = await service.probeDependencies();
    expect(blocked).toEqual({
      ready: false,
      httpStatus: 503,
      body: {
        status: "unavailable",
        reason: "maintenance",
        dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "unavailable" },
      },
    });

    const readyService = createSystemOperationsService(new MemoryHealthRepository());
    const ready = await readyService.probeDependencies();

    expect(ready).toEqual({
      ready: true,
      httpStatus: 200,
      body: {
        status: "ok",
        dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
      },
    });
  });
});
