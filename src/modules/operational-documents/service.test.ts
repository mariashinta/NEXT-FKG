import { beforeEach, describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createOperationalDocumentsService } from "./service";
import { MemoryOperationalDocumentsRepository } from "./memory-repository";
import type { DocumentRequest } from "./types";

const fixtures = createFixtureLoader<DocumentRequest>({
  classId: "bcd15fab-903c-4a44-9d90-bef74919953c",
  kind: "dhk",
});

const service = createOperationalDocumentsService(new MemoryOperationalDocumentsRepository());

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

describe("operational-documents service scaffold", () => {
  beforeEach(() => fixtures.reset());

  it("returns a 16-meeting DHK document model", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await service.getDocumentModel(actorResult.data, fixtures.load());

    expect(result).toMatchObject({ ok: true, data: { kind: "dhk", meetingCount: 16 } });
  });
});
