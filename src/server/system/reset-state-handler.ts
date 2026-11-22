import { timingSafeEqual } from "node:crypto";
import { resetRequestSchema } from "@/modules/system-operations";
import { readEnvironment } from "@/server/config";

function isLoopback(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1"
  );
}

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) {
    return true;
  }

  try {
    return isLoopback(new URL(origin).hostname);
  } catch {
    return false;
  }
}

function matchesToken(expected: string | undefined, supplied: string | null): boolean {
  if (!expected || !supplied?.startsWith("Bearer ")) {
    return false;
  }

  const token = supplied.slice("Bearer ".length);
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(token);

  return (
    expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes)
  );
}

function jsonError(code: string, message: string, status: number): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request): Promise<Response> {
  const environment = readEnvironment();

  if (environment.APP_ENV !== "test" || environment.ENABLE_RESET_API !== "true") {
    return jsonError("NOT_FOUND", "Rute tidak tersedia.", 404);
  }

  const targetHost = new URL(request.url).hostname;

  if (!isLoopback(targetHost) || !isAllowedOrigin(request.headers.get("origin"))) {
    return jsonError("FORBIDDEN", "Akses ditolak.", 403);
  }

  if (!matchesToken(environment.RESET_API_TOKEN, request.headers.get("authorization"))) {
    return jsonError("UNAUTHENTICATED", "Token tidak sah.", 401);
  }

  if (!request.headers.get("content-type")?.includes("application/json")) {
    return jsonError("VALIDATION_ERROR", "Body JSON wajib diisi.", 400);
  }

  let parsed: ReturnType<typeof resetRequestSchema.safeParse>;

  try {
    parsed = resetRequestSchema.safeParse(JSON.parse(await request.text()));
  } catch {
    return jsonError("VALIDATION_ERROR", "Body JSON tidak sah.", 400);
  }

  if (!parsed.success) {
    return jsonError("VALIDATION_ERROR", "Profil seed tidak sah.", 400);
  }

  return Response.json(
    {
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message:
          "Pemulihan stack belum tersedia. Ulangi dengan profil seed yang sama setelah stack disiapkan.",
        phase: "database",
      },
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
