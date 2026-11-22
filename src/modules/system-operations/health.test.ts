import { describe, expect, it } from "vitest";
import { createHealthHandler, MemoryHealthRepository } from "./index";

describe("system health scaffold", () => {
  it("returns unavailable without exposing probe failures", async () => {
    const handler = createHealthHandler(new MemoryHealthRepository("supabaseAuth"));

    const response = await handler(new Request("http://127.0.0.1:3000/health"));
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload).toMatchObject({
      status: "unavailable",
      dependencies: { postgres: "ok", supabaseAuth: "unavailable", seaweedfs: "ok" },
    });
    expect(JSON.stringify(payload)).not.toContain("Synthetic health probe failure.");
  });
});
