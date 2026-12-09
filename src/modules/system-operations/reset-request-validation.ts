import { timingSafeEqual } from "node:crypto";
import { resetRequestSchema } from "./schemas";
import type { ResetRuntimeEnvironment, ResetSeedProfile } from "./reset-types";

const MAX_RESET_BODY_BYTES = 16_384;
const TEST_APP_PORT = "3100";
const loopbackHostnames = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

function isLoopbackHostname(hostname: string): boolean {
  return loopbackHostnames.has(hostname.toLowerCase());
}

function parseAuthorityUrl(rawAuthority: string): URL | null {
  const trimmed = rawAuthority.trim();

  if (trimmed.length === 0) return null;

  const bracketed = trimmed.includes("::") && !trimmed.startsWith("[") ? `[${trimmed}]` : trimmed;

  try {
    return new URL(`http://${bracketed}`);
  } catch {
    return null;
  }
}

function effectiveHttpPort(url: URL): string {
  if (url.port.length > 0) return url.port;

  return url.protocol === "https:" ? "443" : "80";
}

function isValidTestAppOrigin(config: ResetRuntimeEnvironment): URL | null {
  if (!config.appOrigin || config.appPort !== TEST_APP_PORT) return null;

  try {
    const parsed = new URL(config.appOrigin);
    const rootOrigin = parsed.pathname === "/" && parsed.search === "" && parsed.hash === "";

    if (
      parsed.protocol !== "http:" ||
      !isLoopbackHostname(parsed.hostname) ||
      effectiveHttpPort(parsed) !== TEST_APP_PORT ||
      !rootOrigin
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function hasValidForwardedHeader(headerValue: string, expectedPort: string): boolean {
  for (const entry of headerValue.split(",")) {
    for (const part of entry.split(";")) {
      const [rawKey, rawValue] = part.split("=", 2);

      if (!rawKey || rawValue === undefined) continue;

      if (rawKey.trim().toLowerCase() !== "host") continue;

      const unquoted = rawValue.trim().replace(/^"|"$/g, "");
      const parsed = parseAuthorityUrl(unquoted);

      if (!parsed || !isLoopbackHostname(parsed.hostname)) return false;

      if (parsed.port.length > 0 && parsed.port !== expectedPort) return false;
    }
  }

  return true;
}

function hasValidForwardedHostHeader(headerValue: string, expectedPort: string): boolean {
  return headerValue.split(",").every((entry) => {
    const parsed = parseAuthorityUrl(entry);

    if (!parsed || !isLoopbackHostname(parsed.hostname)) return false;

    return parsed.port.length === 0 || parsed.port === expectedPort;
  });
}

function hasValidHostHeader(headerValue: string, expectedPort: string): boolean {
  const parsed = parseAuthorityUrl(headerValue);

  if (!parsed || !isLoopbackHostname(parsed.hostname)) return false;

  return effectiveHttpPort(parsed) === expectedPort;
}

function isLoopbackRequestUrl(rawUrl: string, expectedPort: string): boolean {
  try {
    const requestUrl = new URL(rawUrl);

    return (
      requestUrl.protocol === "http:" &&
      isLoopbackHostname(requestUrl.hostname) &&
      effectiveHttpPort(requestUrl) === expectedPort
    );
  } catch {
    return false;
  }
}

function hasAllowedProxyAndOriginHeaders(request: Request, expectedAppUrl: URL): boolean {
  const expectedPort = effectiveHttpPort(expectedAppUrl);
  const hostHeader = request.headers.get("host");

  if (hostHeader !== null && !hasValidHostHeader(hostHeader, expectedPort)) return false;

  const forwardedHost = request.headers.get("x-forwarded-host");

  if (forwardedHost !== null && !hasValidForwardedHostHeader(forwardedHost, expectedPort)) {
    return false;
  }

  const forwarded = request.headers.get("forwarded");

  if (forwarded !== null && !hasValidForwardedHeader(forwarded, expectedPort)) return false;

  const originHeader = request.headers.get("origin");

  return originHeader === null || originHeader === expectedAppUrl.origin;
}

export function isTestResetRuntimeActive(config: ResetRuntimeEnvironment): boolean {
  return config.appEnv === "test" && config.enableResetApi;
}

export function verifyResetLoopbackAndOrigin(
  request: Request,
  config: ResetRuntimeEnvironment,
): boolean {
  const expectedAppUrl = isValidTestAppOrigin(config);

  if (!expectedAppUrl) return false;

  if (!isLoopbackRequestUrl(request.url, effectiveHttpPort(expectedAppUrl))) return false;

  return hasAllowedProxyAndOriginHeaders(request, expectedAppUrl);
}

export function constantTimeEqual(expected: string, supplied: string): boolean {
  const expectedBytes = Buffer.from(expected, "utf8");
  const suppliedBytes = Buffer.from(supplied, "utf8");

  return (
    expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes)
  );
}

export function verifyResetBearerToken(
  request: Request,
  expectedToken: string | undefined,
): boolean {
  if (!expectedToken) return false;

  const authorization = request.headers.get("authorization");

  if (!authorization || !authorization.startsWith("Bearer ")) return false;

  const suppliedToken = authorization.slice("Bearer ".length);

  if (suppliedToken.length === 0) return false;

  return constantTimeEqual(expectedToken, suppliedToken);
}

async function readBoundedTextBody(
  request: Request,
): Promise<{ ok: true; text: string } | { ok: false; message: string }> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");

  if (Number.isFinite(contentLength) && contentLength > MAX_RESET_BODY_BYTES) {
    return { ok: false, message: "Body JSON melebihi batas ukuran." };
  }

  try {
    const rawBody = await request.text();

    if (Buffer.byteLength(rawBody, "utf8") > MAX_RESET_BODY_BYTES) {
      return { ok: false, message: "Body JSON melebihi batas ukuran." };
    }

    return { ok: true, text: rawBody };
  } catch {
    return { ok: false, message: "Body JSON tidak sah." };
  }
}

export async function parseResetRequestBody(
  request: Request,
): Promise<{ ok: true; seed: ResetSeedProfile } | { ok: false; message: string }> {
  const contentType = request.headers.get("content-type");
  const mediaType = contentType?.split(";", 1)[0]?.trim().toLowerCase();

  if (mediaType !== "application/json") {
    return { ok: false, message: "Body JSON wajib diisi." };
  }

  const bodyResult = await readBoundedTextBody(request);

  if (!bodyResult.ok) return bodyResult;

  try {
    const jsonPayload = JSON.parse(bodyResult.text);
    const parsed = resetRequestSchema.safeParse(jsonPayload);

    if (!parsed.success) {
      return { ok: false, message: "Profil seed tidak sah." };
    }

    return { ok: true, seed: parsed.data.seed };
  } catch {
    return { ok: false, message: "Body JSON tidak sah." };
  }
}
