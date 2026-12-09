import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import postgres from "postgres";
import { expect } from "vitest";
import { type ResetStateSnapshot } from "./health-fixtures";

export function runNextBuild(env: Record<string, string | undefined>): void {
  const result = spawnSync("node", ["scripts/build-next.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    encoding: "utf8",
  });

  if (result.status !== 0) {
    throw new Error(`Build failed (${result.status}): ${result.stderr}\n${result.stdout}`);
  }
}

export async function readManifestRoutes(distDir: string): Promise<string[]> {
  const manifest = JSON.parse(
    await readFile(resolve(distDir, "app-path-routes-manifest.json"), "utf8"),
  );

  return Object.values(manifest);
}

async function waitForServerHealth(origin: string, child: ChildProcess): Promise<void> {
  const deadline = Date.now() + 25_000;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Next.js server exited prematurely with code ${child.exitCode}`);
    }

    try {
      const response = await fetch(new URL("/login", origin), {
        signal: AbortSignal.timeout(1_000),
      });

      await response.body?.cancel();

      return;
    } catch {
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 200));
    }
  }

  throw new Error("Next.js server did not become reachable within 25 seconds.");
}

export async function withNextTestPortServer(
  distDir: string,
  env: Record<string, string | undefined>,
  run: (origin: string) => Promise<void>,
): Promise<void> {
  const origin = "http://127.0.0.1:3100";

  const child = spawn(
    "node",
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3100"],
    {
      cwd: process.cwd(),
      env: { ...process.env, ...env, NEXT_DIST_DIR: distDir, PORT: "3100" },
      stdio: "ignore",
    },
  );

  try {
    await waitForServerHealth(origin, child);
    await run(origin);
  } finally {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise<void>((resolveExit) => {
        const timer = setTimeout(() => {
          if (child.exitCode === null) child.kill("SIGKILL");
          resolveExit();
        }, 5_000);

        child.once("exit", () => {
          clearTimeout(timer);
          resolveExit();
        });
      });
    }
  }
}

export async function restoreControlRow(
  bootstrapUrl: string,
  snapshot: ResetStateSnapshot | undefined,
): Promise<void> {
  if (!snapshot) return;

  const adminSql = postgres(bootstrapUrl, { max: 1 });

  try {
    await adminSql`
      UPDATE ops.reset_state
      SET
        stack_id = ${snapshot.stack_id},
        maintenance = ${snapshot.maintenance},
        seed_profile = ${snapshot.seed_profile},
        phase = ${snapshot.phase},
        updated_at = ${snapshot.updated_at}::text::timestamptz
      WHERE id = 1
    `;
  } finally {
    await adminSql.end({ timeout: 5 });
  }
}

export async function assertRegularBuildRejectsResetRoute(
  appEnvironment: "local" | "production",
  token: string,
): Promise<void> {
  runNextBuild({ APP_ENV: appEnvironment, ENABLE_RESET_API: "false" });
  expect(await readManifestRoutes(".next")).not.toContain("/admin/reset-state");

  await withNextTestPortServer(
    ".next",
    { APP_ENV: appEnvironment, ENABLE_RESET_API: "false" },
    async (origin) => {
      const response = await fetch(new URL("/admin/reset-state", origin), {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          origin,
        },
        body: JSON.stringify({ seed: "qa" }),
      });

      expect(response.status).toBe(404);
    },
  );
}
