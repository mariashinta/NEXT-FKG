import { AuthApiError, AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleAuthProxy } from "./proxy-handler";

function stubEnvironment(): void {
  vi.stubEnv("APP_ENV", "local");
  vi.stubEnv("APP_ORIGIN", "http://127.0.0.1:3000");
  vi.stubEnv("APP_TIME_ZONE", "Asia/Jakarta");
  vi.stubEnv("APP_PORT", "3000");
  vi.stubEnv("DATABASE_URL", "postgresql://user:pass@127.0.0.1:54322/postgres");
  vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("S3_ENDPOINT", "http://127.0.0.1:8333");
  vi.stubEnv("S3_REGION", "us-east-1");
  vi.stubEnv("S3_FORCE_PATH_STYLE", "true");
  vi.stubEnv("S3_BUCKET", "arsip-fkg");
  vi.stubEnv("S3_ACCESS_KEY_ID", "nextfkg-work");
  vi.stubEnv("S3_SECRET_ACCESS_KEY", "test-secret");
}

describe("auth proxy boundary", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-UMUM.01 sets Cache-Control private, no-store even when Supabase Auth is not configured", async () => {
    stubEnvironment();
    vi.stubEnv("SUPABASE_URL", undefined);
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", undefined);

    const response = await handleAuthProxy(
      new NextRequest("http://127.0.0.1:3000/dashboard"),
      () => {
        throw new Error("Supabase client must not be constructed when unconfigured.");
      },
    );

    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("AC-UMUM.01 clears rejected session cookies on proxy pass without wiping transient outages", async () => {
    stubEnvironment();

    const rejectedRequest = new NextRequest("http://127.0.0.1:3000/dashboard", {
      headers: { cookie: "next-fkg-auth-token=stale; next-fkg-auth-token.0=chunk" },
    });

    const rejectedResponse = await handleAuthProxy(rejectedRequest, () => ({
      auth: {
        getUser: async () => ({
          data: { user: null },
          error: new AuthApiError("invalid", 401, "invalid_jwt"),
        }),
      },
    }));

    expect(rejectedResponse.headers.get("cache-control")).toBe("private, no-store");
    expect(rejectedResponse.cookies.get("next-fkg-auth-token")?.value).toBe("");
    expect(rejectedResponse.cookies.get("next-fkg-auth-token.0")?.value).toBe("");

    const missingSessionRequest = new NextRequest("http://127.0.0.1:3000/dashboard", {
      headers: { cookie: "next-fkg-auth-token=corrupt" },
    });

    const missingSessionResponse = await handleAuthProxy(missingSessionRequest, () => ({
      auth: {
        getUser: async () => ({
          data: { user: null },
          error: new AuthSessionMissingError(),
        }),
      },
    }));

    expect(missingSessionResponse.cookies.get("next-fkg-auth-token")?.value).toBe("");

    const outageRequest = new NextRequest("http://127.0.0.1:3000/dashboard", {
      headers: { cookie: "next-fkg-auth-token=valid-session" },
    });

    const outageResponse = await handleAuthProxy(outageRequest, () => ({
      auth: {
        getUser: async () => ({
          data: { user: null },
          error: new AuthApiError("backend down", 503, "service_unavailable"),
        }),
      },
    }));

    expect(outageResponse.headers.get("cache-control")).toBe("private, no-store");
    expect(outageResponse.cookies.get("next-fkg-auth-token")).toBeUndefined();
  });

  it("propagates refreshed cookies and keeps private, no-store Cache-Control", async () => {
    stubEnvironment();

    const request = new NextRequest("http://127.0.0.1:3000/dashboard", {
      headers: { cookie: "next-fkg-auth-token=old" },
    });

    const response = await handleAuthProxy(request, (options) => ({
      auth: {
        getUser: async () => {
          options.cookies.setAll(
            [{ name: "next-fkg-auth-token", value: "refreshed", options: { path: "/" } }],
            { "x-auth-refreshed": "1" },
          );

          return { data: { user: { id: "user-1" } }, error: null };
        },
      },
    }));

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-auth-refreshed")).toBe("1");
    expect(response.cookies.get("next-fkg-auth-token")?.value).toBe("refreshed");
  });
});
