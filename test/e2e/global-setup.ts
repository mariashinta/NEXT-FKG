import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { resolve } from "node:path";

const processRegistryPath = resolve("test-results/e2e-processes.json");
const serverLogPath = resolve("test-results/e2e-server.log");
const startupTimeoutMs = 120_000;
const retryIntervalMs = 250;

// Mode produksi memakai hasil `next build` yang sudah dibuat `complete-check`,
// sehingga tidak ada kompilasi rute saat test berjalan. Default `dev` menjaga
// alur lokal yang tidak memerlukan build lebih dulu.
const serverMode = process.env.PLAYWRIGHT_SERVER_MODE === "production" ? "start" : "dev";

function baseUrl(): string {
  const port = process.env.APP_PORT ?? "3000";

  return process.env.APP_ORIGIN ?? `http://127.0.0.1:${port}`;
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

function startServer(port: string): number {
  const logDescriptor = openSync(serverLogPath, "w");
  let server: ChildProcess;

  try {
    server = spawn(
      "node",
      [
        "node_modules/next/dist/bin/next",
        serverMode,
        ...(serverMode === "dev" ? ["--webpack"] : []),
        "--hostname",
        "127.0.0.1",
        "--port",
        port,
      ],
      {
        cwd: process.cwd(),
        detached: true,
        env: process.env,
        stdio: ["ignore", logDescriptor, logDescriptor],
      },
    );
  } finally {
    closeSync(logDescriptor);
  }

  if (!server.pid) {
    throw new Error("Playwright tidak dapat memulai server Next.js lokal.");
  }

  server.unref();

  return server.pid;
}

async function waitUntilReady(origin: string, pid: number): Promise<void> {
  const deadline = Date.now() + startupTimeoutMs;

  while (Date.now() < deadline) {
    if (await isServerReady(origin)) {
      return;
    }

    try {
      process.kill(pid, 0);
    } catch {
      throw new Error("Server Next.js berhenti sebelum smoke test dimulai.");
    }

    await new Promise((resolveDelay) => setTimeout(resolveDelay, retryIntervalMs));
  }

  throw new Error("Server Next.js tidak siap dalam batas waktu 120 detik.");
}

function assertLoopbackOrigin(origin: string): URL {
  const url = new URL(origin);
  const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

  if (!loopbackHosts.has(url.hostname)) {
    throw new Error("Playwright hanya boleh memakai origin loopback.");
  }

  return url;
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

async function startLocalServer(origin: string, url: URL): Promise<void> {
  await mkdir(resolve("test-results"), { recursive: true });
  const port = process.env.APP_PORT ?? url.port ?? "3000";
  const pid = startServer(port);
  await writeFile(processRegistryPath, JSON.stringify({ pids: [pid] }), "utf8");

  try {
    await waitUntilReady(origin, pid);
  } catch (error) {
    terminateProcessGroup(pid);
    const serverLog = await readFile(serverLogPath, "utf8");
    throw new Error(`Server Next.js tidak siap. Log: ${serverLog}`, { cause: error });
  }
}

export default async function globalSetup(): Promise<void> {
  await rm(processRegistryPath, { force: true });
  const origin = baseUrl();
  const url = assertLoopbackOrigin(origin);

  if (await isServerReady(origin)) {
    if (serverMode === "start") {
      throw new Error(
        `PLAYWRIGHT_SERVER_MODE=production memerlukan origin kosong; sudah ada server pada ${origin}. Hentikan server itu agar Playwright menjalankan build produksi sendiri.`,
      );
    }

    return;
  }

  if (serverMode === "start") {
    const buildId = resolve(process.env.NEXT_DIST_DIR ?? ".next", "BUILD_ID");

    await access(buildId).catch(() => {
      throw new Error(
        `PLAYWRIGHT_SERVER_MODE=production memerlukan hasil build pada ${buildId}. Jalankan \`bun run build\` lebih dulu.`,
      );
    });
  }

  await startLocalServer(origin, url);
}
