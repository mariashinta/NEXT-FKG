import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { createClient } from "@supabase/supabase-js";
import { encodeReply } from "next/dist/compiled/react-server-dom-webpack/client.node.js";
import { z } from "zod";

const appEnvironment = z
  .object({
    APP_ORIGIN: z.string().url().optional(),
    APP_PORT: z.string().min(1).optional(),
    SUPABASE_URL: z.string().url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    QA_SEED_ADMIN_EMAIL: z.email(),
    QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  })
  .parse(process.env);

const actionManifestSchema = z.object({
  node: z.record(z.string(), z.object({ exportedName: z.string().optional() })).optional(),
});

type ActionManifest = z.infer<typeof actionManifestSchema>;

export type AuthenticatedAppClient = {
  origin: string;
  getPage: (path: string) => Promise<{ status: number; bytes: number; durationMs: number }>;
  invokeAction: (
    exportedName: string,
    path: string,
    args: unknown[],
  ) => Promise<{ status: number; body: string; durationMs: number }>;
};

function appOrigin(): string {
  return appEnvironment.APP_ORIGIN ?? `http://127.0.0.1:${appEnvironment.APP_PORT ?? "3100"}`;
}

async function isServerReady(origin: string): Promise<boolean> {
  try {
    const response = await fetch(new URL("/login", origin), {
      signal: AbortSignal.timeout(1_000),
    });

    await response.body?.cancel();

    return true;
  } catch {
    return false;
  }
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
    appEnvironment.SUPABASE_URL,
    appEnvironment.SUPABASE_PUBLISHABLE_KEY,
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
  const origin = appOrigin();

  if (!(await isServerReady(origin))) {
    throw new Error(
      `The test application is not running at ${origin}. Start it with "bun --env-file=.env.test.local run dev:test".`,
    );
  }

  const cookie = await createSessionCookie();

  async function getPage(path: string) {
    const startedAt = performance.now();

    const response = await fetch(new URL(path, origin), {
      headers: { cookie },
      redirect: "manual",
    });

    const bytes = (await response.arrayBuffer()).byteLength;
    const durationMs = performance.now() - startedAt;

    return { status: response.status, bytes, durationMs };
  }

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
        return { status: response.status, body: responseBody, durationMs };
      }

      lastStatus = response.status;
    }

    throw new Error(
      `${exportedName} was rejected by every action manifest (status ${lastStatus}).`,
    );
  }

  return { origin, getPage, invokeAction };
}
