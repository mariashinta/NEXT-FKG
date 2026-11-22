import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createDashboardService } from "./service";
import { MemoryDashboardRepository } from "./memory-repository";

const service = createDashboardService(new MemoryDashboardRepository());

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

describe("dashboard service scaffold", () => {
  it("returns the contract-shaped operational summary", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await service.getOperationalSummary(actorResult.data);

    expect(result).toMatchObject({
      ok: true,
      data: { programCount: 3, archive: { classCount: 0, completeClassCount: 0 } },
    });
  });
});
