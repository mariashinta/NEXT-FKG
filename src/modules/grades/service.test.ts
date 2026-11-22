import { beforeEach, describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createGradesService } from "./service";
import { MemoryGradesRepository } from "./memory-repository";

const fixtures = createFixtureLoader({ classId: "bcd15fab-903c-4a44-9d90-bef74919953c" });
const service = createGradesService(new MemoryGradesRepository());

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

describe("grades service scaffold", () => {
  beforeEach(() => fixtures.reset());

  it("returns an empty grade sheet for an active class", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await service.getGradeSheet(actorResult.data, fixtures.load().classId);

    expect(result).toMatchObject({ ok: true, data: { rosterVersion: 0, rows: [] } });
  });
});
