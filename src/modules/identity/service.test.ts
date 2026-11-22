import { beforeEach, describe, expect, it } from "vitest";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createIdentityService } from "./service";
import { MemoryIdentityRepository } from "./memory-repository";

const fixtures = createFixtureLoader({ email: "admin@example.test", password: "local-only" });
const service = createIdentityService(new MemoryIdentityRepository());

describe("identity scaffold", () => {
  beforeEach(() => fixtures.reset());

  it("returns the Administrator from the in-memory adapter", async () => {
    const credentials = fixtures.load();
    const result = await service.signIn(credentials);

    expect(result).toMatchObject({ ok: true, data: { role: "admin" } });
  });
});
