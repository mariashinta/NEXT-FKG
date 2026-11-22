import { beforeEach, describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createClassesService } from "./service";
import { MemoryClassesRepository } from "./memory-repository";

const fixtures = createFixtureLoader({ id: "bcd15fab-903c-4a44-9d90-bef74919953c" });
const service = createClassesService(new MemoryClassesRepository());

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

describe("classes service scaffold", () => {
  beforeEach(() => fixtures.reset());

  it("returns the contract-shaped class context", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await service.getClassContext(actorResult.data, fixtures.load().id);

    expect(result).toMatchObject({ ok: true, data: { name: "S2 - MIKG - 2026", pjmk: null } });
  });
});
