import "server-only";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { readEnvironment } from "@/server/config";

const forbiddenOriginMessage = "Origin permintaan tidak diizinkan.";

function readAllowedOrigin(): string | null {
  try {
    const configuredOrigin = readEnvironment().APP_ORIGIN;

    if (!configuredOrigin) {
      return null;
    }

    const url = new URL(configuredOrigin);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
}

function isAllowedOrigin(originHeader: string | null): boolean {
  if (!originHeader) {
    return false;
  }

  const allowedOrigin = readAllowedOrigin();

  return Boolean(allowedOrigin && originHeader === allowedOrigin);
}

/** Build the standard FORBIDDEN Result returned when an origin check fails. */
export function forbiddenOriginResult(): Result<null> {
  return failure("FORBIDDEN", forbiddenOriginMessage);
}

/** Validate a request or action Origin header against APP_ORIGIN. */
export function verifyOriginValue(originHeader: string | null): Result<null> {
  if (isAllowedOrigin(originHeader)) {
    return success(null);
  }

  return forbiddenOriginResult();
}

/** Reject HTTP mutations whose Origin header does not exactly match APP_ORIGIN. */
export function rejectCrossOriginRequest(request: Request): Response | null {
  if (isAllowedOrigin(request.headers.get("origin"))) {
    return null;
  }

  return Response.json(
    { error: { code: "FORBIDDEN", message: forbiddenOriginMessage } },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}
