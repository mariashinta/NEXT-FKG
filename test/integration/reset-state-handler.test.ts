import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/server/system/reset-state-handler";

describe("test reset handler scaffold", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns unavailable until the reset stack is implemented", async () => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("ENABLE_RESET_API", "true");
    vi.stubEnv("RESET_API_TOKEN", "test-token");

    const response = await POST(
      new Request("http://127.0.0.1:3000/admin/reset-state", {
        method: "POST",
        headers: {
          authorization: "Bearer test-token",
          "content-type": "application/json",
          origin: "http://127.0.0.1:3000",
        },
        body: JSON.stringify({ seed: "qa" }),
      }),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "DEPENDENCY_UNAVAILABLE", phase: "database" },
    });
  });
});
