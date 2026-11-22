import { healthResponseSchema } from "./schemas";
import type { DependencyStatus, HealthProbes, HealthResponse } from "./types";

async function probe(probeDependency: () => Promise<void>): Promise<DependencyStatus> {
  try {
    await probeDependency();

    return "ok";
  } catch {
    return "unavailable";
  }
}

function isLoopback(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1"
  );
}

export function createHealthHandler(probes: HealthProbes): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    const hostname = new URL(request.url).hostname;

    if (!isLoopback(hostname)) {
      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const [postgres, supabaseAuth, seaweedfs] = await Promise.all([
      probe(() => probes.postgres()),
      probe(() => probes.supabaseAuth()),
      probe(() => probes.seaweedfs()),
    ]);

    const status =
      postgres === "ok" && supabaseAuth === "ok" && seaweedfs === "ok" ? "ok" : "unavailable";

    const body: HealthResponse = healthResponseSchema.parse({
      status,
      dependencies: { postgres, supabaseAuth, seaweedfs },
    });

    return Response.json(body, {
      status: body.status === "ok" ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  };
}
