import { healthResponseSchema } from "./schemas";
import type {
  DependencyReadiness,
  DependencyStatus,
  HealthProbeOptions,
  HealthProbes,
} from "./types";

export const DEFAULT_HEALTH_PROBE_TIMEOUT_MS = 2_000;

async function runWithTimeout<Value>(
  operation: (signal: AbortSignal) => Promise<Value>,
  timeoutMs: number,
): Promise<Value> {
  const controller = new AbortController();
  let onAbort = () => {};

  const abortPromise = new Promise<never>((_resolve, reject) => {
    onAbort = () => {
      reject(new Error("Health probe timed out."));
    };

    controller.signal.addEventListener("abort", onAbort, { once: true });
  });

  const timer = setTimeout(() => {
    controller.abort(new Error("Health probe timed out."));
  }, timeoutMs);

  try {
    const result = await Promise.race([operation(controller.signal), abortPromise]);

    if (controller.signal.aborted) {
      throw new Error("Health probe timed out.");
    }

    return result;
  } finally {
    clearTimeout(timer);
    controller.signal.removeEventListener("abort", onAbort);
  }
}

async function probe(
  probeDependency: (signal: AbortSignal) => Promise<void>,
  timeoutMs: number,
): Promise<DependencyStatus> {
  try {
    await runWithTimeout(probeDependency, timeoutMs);

    return "ok";
  } catch {
    return "unavailable";
  }
}

const loopbackHostnames = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

function isLoopbackHostname(hostname: string): boolean {
  return loopbackHostnames.has(hostname.toLowerCase());
}

function isLoopbackHostValue(hostHeader: string): boolean {
  const trimmed = hostHeader.trim();

  if (trimmed.length === 0) {
    return false;
  }

  try {
    const candidate =
      trimmed.includes(":") && !trimmed.startsWith("[") && trimmed.includes("::")
        ? `http://[${trimmed}]`
        : `http://${trimmed}`;

    return isLoopbackHostname(new URL(candidate).hostname);
  } catch {
    return false;
  }
}

function isLoopbackRequest(request: Request): boolean {
  let requestHostname: string;

  try {
    requestHostname = new URL(request.url).hostname;
  } catch {
    return false;
  }

  if (!isLoopbackHostname(requestHostname)) {
    return false;
  }

  const hostHeader = request.headers.get("host");

  if (hostHeader !== null && !isLoopbackHostValue(hostHeader)) {
    return false;
  }

  const forwardedHost = request.headers.get("x-forwarded-host");

  if (forwardedHost !== null) {
    return forwardedHost.split(",").every((entry) => isLoopbackHostValue(entry));
  }

  return true;
}

type MaintenanceCheckState =
  | { verified: true; active: boolean }
  | { verified: false; active: false };

async function probeMaintenance(
  probes: HealthProbes,
  timeoutMs: number,
): Promise<MaintenanceCheckState> {
  if (!probes.isMaintenance) {
    return { verified: true, active: false };
  }

  const checkMaintenance = probes.isMaintenance.bind(probes);

  try {
    const active = await runWithTimeout((signal) => checkMaintenance(signal), timeoutMs);

    return { verified: true, active };
  } catch {
    return { verified: false, active: false };
  }
}

export async function probeDependencies(
  probes: HealthProbes,
  options?: HealthProbeOptions,
): Promise<DependencyReadiness> {
  const timeoutMs = options?.probeTimeoutMs ?? DEFAULT_HEALTH_PROBE_TIMEOUT_MS;

  const [postgres, supabaseAuth, seaweedfs, maintenance] = await Promise.all([
    probe((signal) => probes.postgres(signal), timeoutMs),
    probe((signal) => probes.supabaseAuth(signal), timeoutMs),
    probe((signal) => probes.seaweedfs(signal), timeoutMs),
    probeMaintenance(probes, timeoutMs),
  ]);

  const dependenciesOk = postgres === "ok" && supabaseAuth === "ok" && seaweedfs === "ok";
  const ready = dependenciesOk && maintenance.verified && !maintenance.active;
  const status = ready ? "ok" : "unavailable";
  const dependencies = { postgres, supabaseAuth, seaweedfs };

  const body = healthResponseSchema.parse(
    maintenance.active ? { status, dependencies, reason: "maintenance" } : { status, dependencies },
  );

  return {
    ready,
    httpStatus: ready ? 200 : 503,
    body,
  };
}

export function createHealthHandler(
  probes: HealthProbes,
  options?: HealthProbeOptions,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    if (!isLoopbackRequest(request)) {
      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const readiness = await probeDependencies(probes, options);

    return Response.json(readiness.body, {
      status: readiness.httpStatus,
      headers: { "Cache-Control": "no-store" },
    });
  };
}
