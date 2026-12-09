import { describe, expect, it } from "vitest";
import { createResetHandler, MemoryResetGateway, type ResetRuntimeEnvironment } from "./index";
import { validResetRequest, validTestResetEnvironment } from "./reset-test-fixtures";

describe("reset state request isolation", () => {
  it("AC-UMUM.01 returns 404 when reset runtime is inactive without mutating", async () => {
    const gateway = new MemoryResetGateway({ stackId: "next-fkg-test-local" });
    let executed = false;

    const inactiveCases: readonly Partial<ResetRuntimeEnvironment>[] = [
      { appEnv: "local", enableResetApi: false },
      { appEnv: "local", enableResetApi: true },
      { appEnv: "production", enableResetApi: false },
      { appEnv: "production", enableResetApi: true },
      { appEnv: "test", enableResetApi: false },
    ];

    for (const overrides of inactiveCases) {
      const handler = createResetHandler({
        readConfig: () => validTestResetEnvironment(overrides),
        gateway,
        executeReset: async () => {
          executed = true;

          return Response.json({ status: "ready", seed: "qa" });
        },
      });

      const response = await handler(validResetRequest());

      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }

    expect(executed).toBe(false);
    expect(gateway.checksRun).toBe(0);
  });

  it("AC-UMUM.01 rejects non-loopback hosts, forwarded hosts, wrong ports, and mismatched origins before token or mutation", async () => {
    const gateway = new MemoryResetGateway({ stackId: "next-fkg-test-local" });
    let executed = false;

    const handler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway,
      executeReset: async () => {
        executed = true;

        return Response.json({ status: "ready", seed: "qa" });
      },
    });

    const rejectedRequests = [
      validResetRequest("http://evil.example:3100/admin/reset-state"),
      validResetRequest("http://127.0.0.1:3000/admin/reset-state"),
      validResetRequest(undefined, { headers: { host: "evil.example:3100" } }),
      validResetRequest(undefined, { headers: { host: "127.0.0.1:3000" } }),
      validResetRequest(undefined, { headers: { "x-forwarded-host": "evil.example" } }),
      validResetRequest(undefined, { headers: { "x-forwarded-host": "127.0.0.1:3000" } }),
      validResetRequest(undefined, { headers: { forwarded: "host=evil.example;proto=http" } }),
      validResetRequest(undefined, { headers: { origin: "http://127.0.0.1:3000" } }),
      validResetRequest(undefined, { headers: { origin: "http://localhost:3100" } }),
      validResetRequest(undefined, { headers: { origin: "https://evil.example" } }),
      validResetRequest(undefined, { headers: { origin: "null" } }),
    ];

    for (const request of rejectedRequests) {
      const response = await handler(request);

      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "FORBIDDEN" },
      });
    }

    expect(executed).toBe(false);
    expect(gateway.checksRun).toBe(0);
  });

  it("AC-UMUM.01 rejects missing, malformed, or mismatched reset bearer tokens with 401 before parsing or mutating", async () => {
    const gateway = new MemoryResetGateway({ stackId: "next-fkg-test-local" });
    let executed = false;

    const tokenCases = [
      { token: "local-only-test-reset-token", authHeader: "" },
      { token: "local-only-test-reset-token", authHeader: "Basic dGVzdDp0ZXN0" },
      { token: "local-only-test-reset-token", authHeader: "Bearer wrong-token" },
      { token: "local-only-test-reset-token", authHeader: "Bearer  local-only-test-reset-token" },
      { token: "", authHeader: "Bearer " },
      { token: undefined, authHeader: "Bearer anything" },
    ];

    for (const testCase of tokenCases) {
      const handler = createResetHandler({
        readConfig: () => validTestResetEnvironment({ resetApiToken: testCase.token }),
        gateway,
        executeReset: async () => {
          executed = true;

          return Response.json({ status: "ready", seed: "qa" });
        },
      });

      const headers = new Headers({
        "content-type": "application/json",
        origin: "http://127.0.0.1:3100",
      });

      if (testCase.authHeader.length > 0) {
        headers.set("authorization", testCase.authHeader);
      }

      const response = await handler(
        new Request("http://127.0.0.1:3100/admin/reset-state", {
          method: "POST",
          headers,
          body: JSON.stringify({ seed: "invalid" }),
        }),
      );

      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "UNAUTHENTICATED" },
      });
    }

    expect(executed).toBe(false);
    expect(gateway.checksRun).toBe(0);
  });

  it("AC-UMUM.03 rejects invalid content-type, malformed JSON, unknown fields, and invalid seed before target probing or mutation", async () => {
    const gateway = new MemoryResetGateway({ stackId: "next-fkg-test-local" });
    let executed = false;

    const handler = createResetHandler({
      readConfig: () => validTestResetEnvironment(),
      gateway,
      executeReset: async () => {
        executed = true;

        return Response.json({ status: "ready", seed: "qa" });
      },
    });

    const invalidInputs = [
      validResetRequest(undefined, { headers: { "content-type": "text/plain" } }),
      validResetRequest(undefined, {
        headers: { "content-type": "application/json-patch+json" },
      }),
      validResetRequest(undefined, { body: "{broken-json" }),
      validResetRequest(undefined, { body: JSON.stringify({ seed: "production" }) }),
      validResetRequest(undefined, { body: JSON.stringify({ seed: "qa", extra: true }) }),
    ];

    for (const request of invalidInputs) {
      const response = await handler(request);

      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "VALIDATION_ERROR" },
      });
    }

    expect(executed).toBe(false);
    expect(gateway.checksRun).toBe(0);
  });
});
