import { beforeEach, describe, expect, it } from "vitest";
import { MemoryIdentityRepository } from "@/modules/identity";
import { createIdentityService } from "@/modules/identity";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createMasterDataService } from "./service";
import { MemoryMasterDataRepository } from "./memory-repository";
import type { MasterEntity } from "./types";

const fixtures = createFixtureLoader<{ entity: MasterEntity; id: string }>({
  entity: "program",
  id: "68cc047d-0864-4207-a41b-1674139a1fac",
});

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

const masterData = createMasterDataService(new MemoryMasterDataRepository());

describe("master-data service scaffold", () => {
  beforeEach(() => fixtures.reset());

  it("returns a contract-shaped program DTO", async () => {
    const input = fixtures.load();

    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await masterData.get(actorResult.data, input.entity, input.id);

    expect(result).toMatchObject({ ok: true, data: { code: "S2-MIKG", level: "S2" } });
  });
});
