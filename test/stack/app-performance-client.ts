import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { createClient } from "@supabase/supabase-js";
import { encodeReply } from "next/dist/compiled/react-server-dom-webpack/client.node.js";
import { z } from "zod";
import { readStackConfiguration } from "@/server/config";

const stackConfiguration = readStackConfiguration("test");
const readinessProbeTimeoutMs = 5_000;
const readinessRetryMs = 250;
const serverStartupWindowMs = 120_000;

const appEnvironment = z
  .object({
    QA_SEED_ADMIN_EMAIL: z.email(),
    QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  })
  .parse(process.env);

const actionManifestSchema = z.object({
  node: z.record(z.string(), z.object({ exportedName: z.string().optional() })).optional(),
});

const actionResultSchema = z.object({
  ok: z.boolean(),
  error: z.unknown().optional(),
});

type ActionManifest = z.infer<typeof actionManifestSchema>;

type ActionResult = z.infer<typeof actionResultSchema>;

export type AuthenticatedAppClient = {
  origin: string;
  warmUp: (paths: string[]) => Promise<void>;
  getPage: (path: string) => Promise<{ status: number; bytes: number; durationMs: number }>;
  invokeAction: (
    exportedName: string,
    path: string,
    args: unknown[],
  ) => Promise<{ status: number; body: string; durationMs: number }>;
};

function parseActionResult(body: string): ActionResult {
  const results = body.split("\n").flatMap((line) => {
    const match = /^[0-9a-f]+:(.+)$/.exec(line);

    if (!match) return [];

    try {
      const parsed = actionResultSchema.safeParse(JSON.parse(match[1]));

      return parsed.success ? [parsed.data] : [];
    } catch {
      return [];
    }
  });

  if (results.length === 0) {
    throw new Error("The Server Action response did not contain a domain result.");
  }

  const failed = results.find((result) => !result.ok);

  if (failed) {
    throw new Error(`The Server Action returned a domain failure: ${JSON.stringify(failed.error)}`);
  }

  return results[0];
}

async function isServerReady(origin: string): Promise<boolean> {
  try {
    const response = await fetch(new URL("/login", origin), {
      signal: AbortSignal.timeout(readinessProbeTimeoutMs),
    });

    await response.body?.cancel();

    return true;
  } catch {
    return false;
  }
}

async function waitForServer(origin: string): Promise<boolean> {
  const deadline = Date.now() + serverStartupWindowMs;

  while (Date.now() < deadline) {
    if (await isServerReady(origin)) return true;

    await new Promise((resolveDelay) => setTimeout(resolveDelay, readinessRetryMs));
  }

  return false;
}

function readActionManifest(path: string): ActionManifest | null {
  try {
    return actionManifestSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  } catch {
    return null;
  }
}

function actionIds(exportedName: string): string[] {
  const manifests = [
    ".next/dev/server/server-reference-manifest.json",
    ".next/server/server-reference-manifest.json",
  ].map(readActionManifest);

  const ids = manifests.flatMap((manifest) =>
    Object.entries(manifest?.node ?? {})
      .filter(([, value]) => value.exportedName === exportedName)
      .map(([id]) => id),
  );

  if (ids.length === 0) {
    throw new Error(`Server Action ${exportedName} was not found in the action manifest.`);
  }

  return [...new Set(ids)];
}

async function createSessionCookie(): Promise<string> {
  const supabase = createClient(
    stackConfiguration.supabaseUrl,
    stackConfiguration.supabasePublishableKey,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const signIn = await supabase.auth.signInWithPassword({
    email: appEnvironment.QA_SEED_ADMIN_EMAIL,
    password: appEnvironment.QA_SEED_ADMIN_PASSWORD,
  });

  if (!signIn.data.session) {
    throw new Error("The QA Administrator sign-in did not return a session.");
  }

  return `next-fkg-auth-token=base64-${Buffer.from(JSON.stringify(signIn.data.session)).toString(
    "base64url",
  )}`;
}

export async function createAuthenticatedAppClient(): Promise<AuthenticatedAppClient> {
  const origin = stackConfiguration.appOrigin;

  if (!(await waitForServer(origin))) {
    throw new Error(
      `The test application did not answer at ${origin} within 120 seconds. Start it with "bun --env-file=.env.test.local run dev:test".`,
    );
  }

  const cookie = await createSessionCookie();

  async function requestPage(path: string) {
    const startedAt = performance.now();

    const response = await fetch(new URL(path, origin), {
      headers: { cookie },
      redirect: "manual",
    });

    const bytes = (await response.arrayBuffer()).byteLength;
    const durationMs = performance.now() - startedAt;

    return { status: response.status, bytes, durationMs };
  }

  async function warmUp(paths: string[]) {
    for (const path of paths) {
      let lastError: unknown;

      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          await requestPage(path);
          lastError = undefined;
          break;
        } catch (error) {
          lastError = error;
          await new Promise((resolveDelay) => setTimeout(resolveDelay, 500));
        }
      }

      if (lastError) throw lastError;
    }
  }

  const getPage = (path: string) => requestPage(path);

  async function invokeAction(exportedName: string, path: string, args: unknown[]) {
    const body = await encodeReply(args);

    const baseHeaders = {
      accept: "text/x-component",
      cookie,
      origin,
    };

    const headers =
      body instanceof FormData
        ? baseHeaders
        : { ...baseHeaders, "content-type": "text/plain;charset=UTF-8" };

    let lastStatus = 0;

    for (const id of actionIds(exportedName)) {
      const startedAt = performance.now();

      const response = await fetch(new URL(path, origin), {
        method: "POST",
        headers: { ...headers, "next-action": id },
        body,
      });

      const responseBody = await response.text();
      const durationMs = performance.now() - startedAt;

      if (response.status !== 409) {
        if (response.status === 200) parseActionResult(responseBody);

        return { status: response.status, body: responseBody, durationMs };
      }

      lastStatus = response.status;
    }

    throw new Error(
      `${exportedName} was rejected by every action manifest (status ${lastStatus}).`,
    );
  }

  return { origin, warmUp, getPage, invokeAction };
}
