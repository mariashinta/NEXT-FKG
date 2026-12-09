import { afterEach, describe, expect, it, vi } from "vitest";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  applicationWorkGate,
  isPersistedTestMaintenance,
  withRouteHandlerWorkPermit,
  withServerActionWorkPermit,
  WorkGateMaintenanceError,
} from "@/server/system/work-gate";

describe("server work gate integration", () => {
  afterEach(() => {
    applicationWorkGate.endMaintenance();
    vi.unstubAllEnvs();
  });

  it("AC-UMUM.03 rejects Route Handlers, Server Actions, and RLS DB access during maintenance", async () => {
    vi.stubEnv("APP_ENV", "local");
    applicationWorkGate.beginMaintenance();

    let routeExecuted = false;

    const routeResponse = await withRouteHandlerWorkPermit(async () => {
      routeExecuted = true;

      return Response.json({ ok: true });
    });

    expect(routeExecuted).toBe(false);
    expect(routeResponse.status).toBe(503);
    expect(routeResponse.headers.get("cache-control")).toBe("no-store");
    await expect(routeResponse.json()).resolves.toMatchObject({
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });

    let actionExecuted = false;

    const actionResult = await withServerActionWorkPermit(async () => {
      actionExecuted = true;

      return { ok: true, data: "ok" };
    });

    expect(actionExecuted).toBe(false);
    expect(actionResult).toMatchObject({
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });

    await expect(
      withIdentityRlsContext("10000000-0000-4000-8000-000000000002", async () => "should-not-run"),
    ).rejects.toBeInstanceOf(WorkGateMaintenanceError);

    applicationWorkGate.endMaintenance();

    const resumedRoute = await withRouteHandlerWorkPermit(async () =>
      Response.json({ status: "ok" }),
    );

    expect(resumedRoute.status).toBe(200);
  });

  it("AC-UMUM.03 fails closed on persisted maintenance checks when test reset runtime lacks control DB", async () => {
    vi.stubEnv("APP_ENV", "local");
    await expect(isPersistedTestMaintenance()).resolves.toBe(false);

    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("ENABLE_RESET_API", "true");
    vi.stubEnv("RESET_CONTROL_DATABASE_URL", "");

    await expect(isPersistedTestMaintenance()).resolves.toBe(true);

    const blockedResponse = await withRouteHandlerWorkPermit(async () =>
      Response.json({ ok: true }),
    );

    expect(blockedResponse.status).toBe(503);
    await expect(blockedResponse.json()).resolves.toMatchObject({
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });
  });
});
