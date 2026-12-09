import {
  createServer as createHttpServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { createServer as createNetServer, type Socket } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createHealthHandler,
  createLiveHealthProbes,
  MemoryHealthRepository,
} from "@/modules/system-operations";

const addressPortSchema = z.object({ port: z.number().int().positive() });

const environmentKeys = [
  "APP_ENV",
  "ENABLE_RESET_API",
  "DATABASE_URL",
  "RESET_CONTROL_DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_FORCE_PATH_STYLE",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const savedEnvironment = new Map(environmentKeys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const [key, value] of savedEnvironment) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

async function startHttpServer(
  onRequest: (request: IncomingMessage, response: ServerResponse) => void,
): Promise<{ port: number; close: () => Promise<void> }> {
  const sockets = new Set<Socket>();
  const server = createHttpServer(onRequest);

  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const { port } = addressPortSchema.parse(server.address());

  return {
    port,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

async function startHangingTcpServer(): Promise<{ port: number; close: () => Promise<void> }> {
  const sockets = new Set<Socket>();

  const server = createNetServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const { port } = addressPortSchema.parse(server.address());

  return {
    port,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

describe("health route handler integration", () => {
  it("returns a ready response when every dependency probe succeeds", async () => {
    const handler = createHealthHandler(new MemoryHealthRepository());

    const response = await handler(new Request("http://localhost:3000/health"));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      status: "ok",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });
  });

  it("AC-UMUM.03 bounds live dependency probes with per-dependency timeout, single S3 attempt, and no secret leaks", async () => {
    let authAborted = false;
    let authReceived = false;
    let s3Requests = 0;

    const authServer = await startHttpServer((_request, response) => {
      authReceived = true;
      response.on("close", () => {
        if (!response.writableEnded) authAborted = true;
      });
    });

    const s3Server = await startHttpServer((_request, response) => {
      s3Requests += 1;
      response.writeHead(503).end();
    });

    const postgresServer = await startHangingTcpServer();

    Object.assign(process.env, {
      APP_ENV: "local",
      DATABASE_URL: `postgresql://app_runtime:secret-pw@127.0.0.1:${postgresServer.port}/postgres`,
      SUPABASE_URL: `http://127.0.0.1:${authServer.port}`,
      SUPABASE_PUBLISHABLE_KEY: "secret-publishable-key",
      S3_ENDPOINT: `http://127.0.0.1:${s3Server.port}`,
      S3_REGION: "us-east-1",
      S3_FORCE_PATH_STYLE: "true",
      S3_BUCKET: "arsip-fkg",
      S3_ACCESS_KEY_ID: "nextfkg-work",
      S3_SECRET_ACCESS_KEY: "secret-access-key",
    });

    try {
      const probes = createLiveHealthProbes({ probeTimeoutMs: 250 });
      const handler = createHealthHandler(probes, { probeTimeoutMs: 250 });
      const startedAt = Date.now();
      const response = await handler(new Request("http://127.0.0.1:3000/health"));
      const elapsedMs = Date.now() - startedAt;
      const payloadText = await response.text();

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(elapsedMs).toBeLessThan(1_200);
      expect(s3Requests).toBe(1);
      expect(authReceived).toBe(true);
      await expect.poll(() => authAborted, { timeout: 1_000 }).toBe(true);
      expect(JSON.parse(payloadText)).toEqual({
        status: "unavailable",
        dependencies: {
          postgres: "unavailable",
          supabaseAuth: "unavailable",
          seaweedfs: "unavailable",
        },
      });
      expect(payloadText).not.toContain("secret-pw");
      expect(payloadText).not.toContain("secret-publishable-key");
      expect(payloadText).not.toContain("secret-access-key");
      expect(payloadText).not.toContain(String(postgresServer.port));
    } finally {
      await Promise.all([authServer.close(), s3Server.close(), postgresServer.close()]);
    }
  });

  it("AC-UMUM.03 fails closed when test reset control database is configured but unavailable", async () => {
    const authServer = await startHttpServer((_request, response) => {
      response.writeHead(200, { "content-type": "application/json" }).end("{}");
    });

    const resetControlServer = await startHangingTcpServer();

    Object.assign(process.env, {
      APP_ENV: "test",
      RESET_CONTROL_DATABASE_URL: `postgresql://app_reset_control:secret-reset@127.0.0.1:${resetControlServer.port}/postgres`,
      SUPABASE_URL: `http://127.0.0.1:${authServer.port}`,
      SUPABASE_PUBLISHABLE_KEY: "public-key",
    });

    try {
      const probes = createLiveHealthProbes({ probeTimeoutMs: 250 });

      const handler = createHealthHandler(
        {
          postgres: async () => {},
          supabaseAuth: probes.supabaseAuth,
          seaweedfs: async () => {},
          isMaintenance: probes.isMaintenance,
        },
        { probeTimeoutMs: 250 },
      );

      const response = await handler(new Request("http://127.0.0.1:3100/health"));
      const payloadText = await response.text();

      expect(response.status).toBe(503);
      expect(JSON.parse(payloadText)).toEqual({
        status: "unavailable",
        dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
      });
      expect(payloadText).not.toContain("secret-reset");
    } finally {
      await Promise.all([authServer.close(), resetControlServer.close()]);
    }
  });

  it("AC-UMUM.03 returns 503 when reset is enabled without RESET_CONTROL_DATABASE_URL", async () => {
    process.env.APP_ENV = "test";
    process.env.ENABLE_RESET_API = "true";
    delete process.env.RESET_CONTROL_DATABASE_URL;

    const liveProbes = createLiveHealthProbes();

    const handler = createHealthHandler({
      postgres: async () => {},
      supabaseAuth: async () => {},
      seaweedfs: async () => {},
      isMaintenance: liveProbes.isMaintenance,
    });

    const response = await handler(new Request("http://127.0.0.1:3100/health"));
    const payloadText = await response.text();

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(JSON.parse(payloadText)).toEqual({
      status: "unavailable",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });
    expect(payloadText).not.toContain("RESET_CONTROL_DATABASE_URL");
  });
});
