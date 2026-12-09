import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { proxy } from "@/proxy";
import { AUTH_COOKIE_NAME } from "@/server/supabase-auth-client";
import { applicationWorkGate } from "@/server/system/work-gate";

type LoopbackAuthServer = {
  url: string;
  getCallCount: () => number;
  holdNextCall: () => { waitForArrival: () => Promise<void>; release: () => void };
  close: () => Promise<void>;
};

function createTestSessionCookieValue(): string {
  const payload = Buffer.from(
    JSON.stringify({
      access_token: "test-access-token",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: 9_999_999_999,
      refresh_token: "test-refresh-token",
      user: {
        id: "10000000-0000-4000-8000-000000000002",
        email: "qa-admin@example.test",
      },
    }),
  ).toString("base64url");

  return `base64-${payload}`;
}

function writeJson(
  response: ServerResponse<IncomingMessage>,
  statusCode: number,
  body: string,
): void {
  response.writeHead(statusCode, {
    "content-type": "application/json",
    "content-length": String(Buffer.byteLength(body)),
  });
  response.end(body);
}

async function createLoopbackAuthServer(): Promise<LoopbackAuthServer> {
  let calls = 0;
  let pendingHold: { onArrive: () => void; waitRelease: Promise<void> } | undefined;

  const userPayload = JSON.stringify({
    id: "10000000-0000-4000-8000-000000000002",
    aud: "authenticated",
    role: "authenticated",
    email: "qa-admin@example.test",
  });

  const server = createServer((request, response) => {
    calls += 1;

    if (pendingHold) {
      const hold = pendingHold;
      pendingHold = undefined;
      hold.onArrive();

      void hold.waitRelease.then(() => writeJson(response, 200, userPayload));

      return;
    }

    writeJson(response, 200, userPayload);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = z.object({ port: z.number().int().positive() }).safeParse(server.address());

  if (!address.success) {
    throw new Error("Expected TCP port for loopback Auth server.");
  }

  return {
    url: `http://127.0.0.1:${address.data.port}`,
    getCallCount: () => calls,
    holdNextCall: () => {
      let notifyArrive!: () => void;

      const arrived = new Promise<void>((resolve) => {
        notifyArrive = resolve;
      });

      let notifyRelease!: () => void;

      const released = new Promise<void>((resolve) => {
        notifyRelease = resolve;
      });

      pendingHold = { onArrive: notifyArrive, waitRelease: released };

      return { waitForArrival: () => arrived, release: () => notifyRelease() };
    },
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.closeAllConnections?.();
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      }),
  };
}

function createMatchedRequest(): NextRequest {
  const request = new NextRequest("http://127.0.0.1:3100/dashboard");
  request.cookies.set(AUTH_COOKIE_NAME, createTestSessionCookieValue());

  return request;
}

describe("proxy work-permit gating during reset maintenance", () => {
  const servers: LoopbackAuthServer[] = [];

  afterEach(async () => {
    applicationWorkGate.endMaintenance();
    vi.unstubAllEnvs();

    for (const server of servers.splice(0)) {
      await server.close();
    }
  });

  it("AC-UMUM.03 drains active Proxy Auth refresh permits before maintenance and makes zero Supabase Auth calls during maintenance", async () => {
    const authServer = await createLoopbackAuthServer();
    servers.push(authServer);

    vi.stubEnv("APP_ENV", "local");
    vi.stubEnv("SUPABASE_URL", authServer.url);
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key");

    const heldCall = authServer.holdNextCall();
    const activeProxyPromise = proxy(createMatchedRequest());

    await heldCall.waitForArrival();
    expect(authServer.getCallCount()).toBe(1);

    applicationWorkGate.beginMaintenance();

    let drained = false;

    const drainPromise = applicationWorkGate.waitForDrain(2_000).then((result) => {
      drained = result;

      return result;
    });

    await Promise.resolve();
    expect(drained).toBe(false);

    const maintenanceResponse = await proxy(createMatchedRequest());

    expect(maintenanceResponse.headers.get("cache-control")).toBe("private, no-store");
    expect(authServer.getCallCount()).toBe(1);

    heldCall.release();
    await activeProxyPromise;
    await expect(drainPromise).resolves.toBe(true);
    expect(drained).toBe(true);
  });
});
