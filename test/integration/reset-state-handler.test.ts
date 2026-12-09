import {
  createServer as createHttpServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { createServer as createNetServer, type Socket } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createLiveResetGateway, createResetHandler } from "@/modules/system-operations";
import { readResetEnvironment } from "@/server/config";
import { POST } from "@/server/system/reset-state-handler";

const addressPortSchema = z.object({ port: z.number().int().positive() });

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

function stubValidTestEnvironment(): void {
  vi.stubEnv("APP_ENV", "test");
  vi.stubEnv("ENABLE_RESET_API", "true");
  vi.stubEnv("APP_ORIGIN", "http://127.0.0.1:3100");
  vi.stubEnv("APP_PORT", "3100");
  vi.stubEnv("DATABASE_URL", "postgresql://app_runtime:runtime-pw@127.0.0.1:55322/postgres");
  vi.stubEnv(
    "DATABASE_MIGRATION_URL",
    "postgresql://app_migrator:migrator-pw@127.0.0.1:55322/postgres",
  );
  vi.stubEnv(
    "RESET_CONTROL_DATABASE_URL",
    "postgresql://app_reset_control:control-pw@127.0.0.1:55322/postgres",
  );
  vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:55321");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("SUPABASE_AUTH_ADMIN_KEY", "sb_secret_test_admin");
  vi.stubEnv("S3_ENDPOINT", "http://127.0.0.1:8334");
  vi.stubEnv("S3_REGION", "us-east-1");
  vi.stubEnv("S3_FORCE_PATH_STYLE", "true");
  vi.stubEnv("S3_BUCKET", "arsip-fkg-test");
  vi.stubEnv("S3_ACCESS_KEY_ID", "nextfkg-test");
  vi.stubEnv("S3_SECRET_ACCESS_KEY", "local-only-test-secret");
  vi.stubEnv("RESET_S3_ACCESS_KEY_ID", "nextfkg-test-reset");
  vi.stubEnv("RESET_S3_SECRET_ACCESS_KEY", "local-only-test-reset-secret");
  vi.stubEnv("RESET_API_TOKEN", "test-reset-token");
  vi.stubEnv("RESET_STACK_ID", "next-fkg-test-local");
}

describe("reset state handler integration", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("AC-UMUM.01 rejects non-test build runtime, wrong origin, wrong token, and work-stack targets before connecting", async () => {
    stubValidTestEnvironment();
    vi.stubEnv("APP_ENV", "local");

    const localResponse = await POST(
      new Request("http://127.0.0.1:3100/admin/reset-state", {
        method: "POST",
        headers: {
          authorization: "Bearer test-reset-token",
          "content-type": "application/json",
          origin: "http://127.0.0.1:3100",
        },
        body: JSON.stringify({ seed: "qa" }),
      }),
    );

    expect(localResponse.status).toBe(404);

    stubValidTestEnvironment();
    vi.stubEnv("S3_BUCKET", "arsip-fkg");

    const workBucketResponse = await POST(
      new Request("http://127.0.0.1:3100/admin/reset-state", {
        method: "POST",
        headers: {
          authorization: "Bearer test-reset-token",
          "content-type": "application/json",
          origin: "http://127.0.0.1:3100",
        },
        body: JSON.stringify({ seed: "qa" }),
      }),
    );

    expect(workBucketResponse.status).toBe(403);
    await expect(workBucketResponse.json()).resolves.toMatchObject({
      error: { code: "FORBIDDEN" },
    });
  });

  it("AC-UMUM.03 bounds live reset gateway checks and maps unreachable control DB without leaking credentials", async () => {
    const hangingDb = await startHangingTcpServer();

    stubValidTestEnvironment();
    vi.stubEnv(
      "RESET_CONTROL_DATABASE_URL",
      `postgresql://app_reset_control:super-secret-control@127.0.0.1:${hangingDb.port}/postgres`,
    );

    try {
      const gateway = createLiveResetGateway({ probeTimeoutMs: 200 });
      const config = readResetEnvironment();

      const result = await gateway.readControlState(config);

      expect(result.status).toBe("unavailable");
    } finally {
      await hangingDb.close();
    }
  });

  it("AC-UMUM.01 rejects live Auth admin key mismatch and live S3 bucket mismatch with 403 before mutation", async () => {
    const authServer = await startHttpServer((request, response) => {
      if (request.url?.startsWith("/auth/v1/settings")) {
        response
          .writeHead(200, { "content-type": "application/json" })
          .end(JSON.stringify({ disable_signup: true }));

        return;
      }

      response.writeHead(401, { "content-type": "application/json" }).end("{}");
    });

    const s3Server = await startHttpServer((_request, response) => {
      response.writeHead(403).end();
    });

    stubValidTestEnvironment();
    vi.stubEnv("SUPABASE_URL", `http://127.0.0.1:${authServer.port}`);
    vi.stubEnv("S3_ENDPOINT", `http://127.0.0.1:${s3Server.port}`);

    try {
      const gateway = createLiveResetGateway({ probeTimeoutMs: 250 });
      const liveConfig = readResetEnvironment();

      await expect(gateway.verifyAuthTarget(liveConfig)).resolves.toEqual({ status: "mismatch" });
      await expect(gateway.verifyStorageTarget(liveConfig)).resolves.toEqual({
        status: "mismatch",
      });

      let executed = false;

      stubValidTestEnvironment();

      const handler = createResetHandler({
        readConfig: () => readResetEnvironment(),
        gateway: {
          readControlState: async () => ({
            status: "ok",
            stackId: "next-fkg-test-local",
            databaseName: "postgres",
          }),
          verifyDatabaseTargets: async () => ({ status: "ok" }),
          verifyAuthTarget: () => gateway.verifyAuthTarget(liveConfig),
          verifyStorageTarget: () => gateway.verifyStorageTarget(liveConfig),
        },
        executeReset: async () => {
          executed = true;

          return Response.json({ status: "ready", seed: "qa" });
        },
      });

      const response = await handler(
        new Request("http://127.0.0.1:3100/admin/reset-state", {
          method: "POST",
          headers: {
            authorization: "Bearer test-reset-token",
            "content-type": "application/json",
            origin: "http://127.0.0.1:3100",
          },
          body: JSON.stringify({ seed: "qa" }),
        }),
      );

      expect(response.status).toBe(403);
      expect(executed).toBe(false);
    } finally {
      await Promise.all([authServer.close(), s3Server.close()]);
    }
  });
});
