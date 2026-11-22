import { beforeEach, describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createArchiveService } from "./service";
import { MemoryArchiveRepository } from "./memory-repository";

const fixtures = createFixtureLoader({ scope: {} });
const service = createArchiveService(new MemoryArchiveRepository());

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

describe("archive service scaffold", () => {
  beforeEach(() => fixtures.reset());

  it("reports an empty archive scope with zero counts", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await service.getCompleteness(actorResult.data, fixtures.load().scope);

    expect(result).toMatchObject({ ok: true, data: { classCount: 0, completeClassCount: 0 } });
  });
});
