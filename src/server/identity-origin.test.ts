import { afterEach, describe, expect, it, vi } from "vitest";
import { rejectCrossOriginRequest, verifyOriginValue } from "./identity-origin";

function setValidEnvironment(appOrigin: string): void {
  vi.stubEnv("APP_ENV", "local");
  vi.stubEnv("APP_ORIGIN", appOrigin);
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

describe("origin boundary verification", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-UMUM.01 rejects missing, scheme-mismatched, port-mismatched, and cross-origin values", () => {
    setValidEnvironment("http://127.0.0.1:3000");

    const rejectedOrigins: Array<string | null> = [
      null,
      "",
      "https://attacker.example",
      "https://127.0.0.1:3000",
      "http://127.0.0.1:3100",
      "http://localhost:3000",
    ];

    for (const origin of rejectedOrigins) {
      expect(verifyOriginValue(origin)).toEqual({
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Origin permintaan tidak diizinkan.",
        },
      });

      const headers = new Headers();

      if (origin !== null) {
        headers.set("origin", origin);
      }

      const response = rejectCrossOriginRequest(
        new Request("http://127.0.0.1:3000/api/test", { method: "POST", headers }),
      );

      expect(response?.status).toBe(403);
      expect(response?.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("AC-UMUM.01 rejects mutation requests when APP_ORIGIN configuration is invalid", async () => {
    for (const invalidOrigin of ["not-a-valid-origin", "ftp://127.0.0.1:3000"]) {
      vi.stubEnv("APP_ENV", "production");
      vi.stubEnv("APP_ORIGIN", invalidOrigin);

      expect(verifyOriginValue("http://127.0.0.1:3000")).toEqual({
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Origin permintaan tidak diizinkan.",
        },
      });

      const response = rejectCrossOriginRequest(
        new Request("http://127.0.0.1:3000/api/test", {
          method: "POST",
          headers: { origin: "http://127.0.0.1:3000" },
        }),
      );

      expect(response?.status).toBe(403);
      expect(response?.headers.get("cache-control")).toBe("no-store");
      await expect(response?.json()).resolves.toEqual({
        error: {
          code: "FORBIDDEN",
          message: "Origin permintaan tidak diizinkan.",
        },
      });
    }
  });

  it("AC-UMUM.01 allows exact and trailing-slash APP_ORIGIN configurations", () => {
    for (const configuredOrigin of ["http://127.0.0.1:3000", "http://127.0.0.1:3000/"]) {
      setValidEnvironment(configuredOrigin);

      expect(verifyOriginValue("http://127.0.0.1:3000")).toEqual({ ok: true, data: null });
      expect(
        rejectCrossOriginRequest(
          new Request("http://127.0.0.1:3000/api/test", {
            method: "POST",
            headers: { origin: "http://127.0.0.1:3000" },
          }),
        ),
      ).toBeNull();
    }
  });
});
