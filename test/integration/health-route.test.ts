import { describe, expect, it } from "vitest";
import { createHealthHandler, MemoryHealthRepository } from "@/modules/system-operations";

describe("health route handler integration", () => {
  it("returns a ready response when every dependency probe succeeds", async () => {
    const handler = createHealthHandler(new MemoryHealthRepository());

    const response = await handler(new Request("http://localhost:3000/health"));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      status: "ok",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });
  });
});
