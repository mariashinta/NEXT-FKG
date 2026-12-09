import "server-only";
import postgres from "postgres";
import { z } from "zod";
import { createWorkGate, type WorkGate, type WorkPermit } from "@/modules/system-operations";
import { failure, type Result } from "@/modules/shared";
import { readEnvironment, readResetControlDatabaseUrl } from "@/server/config";

export const MAINTENANCE_UNAVAILABLE_MESSAGE =
  "Stack uji sedang dalam pemeliharaan. Coba lagi setelah reset selesai.";

const postgresErrorSchema = z.object({ code: z.string().optional() }).passthrough();

type ResetControlClientCache = { url: string; client: ReturnType<typeof postgres> };

declare global {
  var __nextFkgApplicationWorkGate: WorkGate | undefined;
  var __nextFkgResetControlClient: ResetControlClientCache | undefined;
}

export class WorkGateMaintenanceError extends Error {
  readonly code = "57P03";

  constructor(message = MAINTENANCE_UNAVAILABLE_MESSAGE) {
    super(message);
    this.name = "WorkGateMaintenanceError";
  }
}

export async function closeResetControlPool(): Promise<void> {
  const active = globalThis.__nextFkgResetControlClient;

  if (!active) return;

  globalThis.__nextFkgResetControlClient = undefined;
  await active.client.end({ timeout: 5 });
}

function getResetControlClient(connectionString: string): ReturnType<typeof postgres> {
  const cached = globalThis.__nextFkgResetControlClient;

  if (cached && cached.url === connectionString) {
    return cached.client;
  }

  if (cached) {
    globalThis.__nextFkgResetControlClient = undefined;
    void cached.client.end({ timeout: 2 });
  }

  const client = postgres(connectionString, {
    max: 2,
    idle_timeout: 5,
    connect_timeout: 2,
    connection: { statement_timeout: 1_500 },
  });

  globalThis.__nextFkgResetControlClient = { url: connectionString, client };

  return client;
}

function isMissingControlRelation(error: Error): boolean {
  const parsed = postgresErrorSchema.safeParse(error);
  const code = parsed.success ? parsed.data.code : undefined;

  return code === "42P01" || code === "3F000";
}

export async function isPersistedTestMaintenance(): Promise<boolean> {
  const environment = readEnvironment();

  if (environment.APP_ENV !== "test") {
    return false;
  }

  const resetApiEnabled = environment.ENABLE_RESET_API === "true";
  let controlUrl: string | undefined;

  try {
    controlUrl = readResetControlDatabaseUrl();
  } catch {
    return true;
  }

  if (!controlUrl) {
    return resetApiEnabled;
  }

  try {
    const client = getResetControlClient(controlUrl);
    const signal = AbortSignal.timeout(1_500);

    const rows = await client<{ maintenance: boolean }[]>`
      SELECT maintenance
      FROM ops.reset_state
      WHERE id = 1
    `.signal(signal);

    if (rows.length === 0) {
      return resetApiEnabled;
    }

    return Boolean(rows[0].maintenance);
  } catch (error) {
    if (!resetApiEnabled && error instanceof Error && isMissingControlRelation(error)) {
      return false;
    }

    return true;
  }
}

export const applicationWorkGate = (globalThis.__nextFkgApplicationWorkGate ??= createWorkGate({
  isPersistedMaintenance: isPersistedTestMaintenance,
}));

export function runWithApplicationWorkPermit<ResultValue>(
  work: () => Promise<ResultValue>,
  onPaused: () => ResultValue | Promise<ResultValue>,
): Promise<ResultValue> {
  return applicationWorkGate.runWithPermit(work, onPaused);
}

export function acquireApplicationStreamPermit(): Promise<WorkPermit | null> {
  return applicationWorkGate.acquireDetachedPermit();
}

export function withServerActionWorkPermit<ResultValue>(
  work: () => Promise<Result<ResultValue>>,
): Promise<Result<ResultValue>> {
  return applicationWorkGate.runWithPermit(work, () =>
    failure("DEPENDENCY_UNAVAILABLE", MAINTENANCE_UNAVAILABLE_MESSAGE),
  );
}

export function withRouteHandlerWorkPermit(work: () => Promise<Response>): Promise<Response> {
  return applicationWorkGate.runWithPermit(work, () =>
    Response.json(
      {
        error: {
          code: "DEPENDENCY_UNAVAILABLE",
          message: MAINTENANCE_UNAVAILABLE_MESSAGE,
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    ),
  );
}
