import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { expect, test } from "@playwright/test";
import { z } from "zod";

const startupTimeoutMs = 30_000;
const retryIntervalMs = 200;
const addressPortSchema = z.object({ port: z.number().int().positive() });

async function reserveLoopbackPort(): Promise<number> {
  const server = createServer();

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", () => resolveListen());
  });

  const parsedAddress = addressPortSchema.safeParse(server.address());

  await new Promise<void>((resolveClose) => {
    server.close(() => resolveClose());
  });

  if (!parsedAddress.success) {
    throw new Error("Could not reserve a loopback port.");
  }

  return parsedAddress.data.port;
}

function productionEnvironment(port: number): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NODE_ENV: "production",
    APP_ENV: "production",
    APP_PORT: String(port),
    APP_ORIGIN: `http://127.0.0.1:${port}`,
    ENABLE_RESET_API: "false",
  };
}

function runProductionBuild(environment: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolveBuild, rejectBuild) => {
    const output: string[] = [];

    const child = spawn("node", ["scripts/build-next.mjs"], {
      cwd: process.cwd(),
      env: environment,
      stdio: ["ignore", "pipe", "pipe"],
    });

    child.stdout?.on("data", (chunk: Buffer) => output.push(chunk.toString("utf8")));
    child.stderr?.on("data", (chunk: Buffer) => output.push(chunk.toString("utf8")));
    child.on("error", rejectBuild);
    child.on("exit", (code) => {
      if (code === 0) {
        resolveBuild();

        return;
      }

      rejectBuild(new Error(`Production Next.js build failed (${code}):\n${output.join("")}`));
    });
  });
}

async function isServerReady(origin: string): Promise<boolean> {
  try {
    const response = await fetch(new URL("/login", origin), { signal: AbortSignal.timeout(1_000) });
    await response.body?.cancel();

    return true;
  } catch {
    return false;
  }
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);

    return true;
  } catch {
    return false;
  }
}

async function waitForServerReady(origin: string, pid: number, logs: string[]): Promise<void> {
  const deadline = Date.now() + startupTimeoutMs;

  while (Date.now() < deadline) {
    if (await isServerReady(origin)) {
      return;
    }

    if (!isProcessAlive(pid)) {
      throw new Error(`Production Next.js server exited early:\n${logs.join("")}`);
    }

    await new Promise((resolveDelay) => setTimeout(resolveDelay, retryIntervalMs));
  }

  throw new Error(`Production Next.js server did not become ready:\n${logs.join("")}`);
}

function terminateProcessGroup(pid: number): void {
  try {
    process.kill(-pid, "SIGTERM");
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ESRCH") {
      throw error;
    }
  }
}

async function startProductionServer(
  port: number,
  environment: NodeJS.ProcessEnv,
): Promise<{ origin: string; stop: () => void }> {
  const origin = `http://127.0.0.1:${port}`;
  const logs: string[] = [];

  const server: ChildProcess = spawn(
    "node",
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: process.cwd(),
      detached: true,
      env: environment,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  server.stdout?.on("data", (chunk: Buffer) => logs.push(chunk.toString("utf8")));
  server.stderr?.on("data", (chunk: Buffer) => logs.push(chunk.toString("utf8")));

  if (!server.pid) {
    throw new Error("Could not start the production Next.js server.");
  }

  const pid = server.pid;
  server.unref();

  try {
    await waitForServerReady(origin, pid, logs);
  } catch (error) {
    terminateProcessGroup(pid);
    throw error;
  }

  return {
    origin,
    stop: () => terminateProcessGroup(pid),
  };
}

test(
  "AC-AR-005.04 production archive export requires authentication",
  { tag: "@heavy" },
  async ({ request }) => {
    test.setTimeout(90_000);

    const port = await reserveLoopbackPort();
    const environment = productionEnvironment(port);

    await runProductionBuild(environment);
    const server = await startProductionServer(port, environment);

    try {
      const response = await request.get(`${server.origin}/api/archive/summary/export`);

      expect(response.status()).toBe(401);
      expect(response.headers()["cache-control"]).toContain("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "UNAUTHENTICATED" },
      });
    } finally {
      server.stop();
    }
  },
);
