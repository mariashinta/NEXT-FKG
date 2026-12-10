import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import type { Result } from "@/modules/shared";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
import { createQaAdministratorId } from "./master-data-fixtures";
import {
  assertNoErrors,
  measureConcurrentOperations,
  printTimingSummaries,
} from "./performance-metrics";
import {
  createResponseTimeFixture,
  removeResponseTimeFixture,
  type ResponseTimeFixture,
} from "./response-time-fixtures";

const concurrentUsers = 200;
const standardTargetMs = 2_000;

let administrator: Administrator | null = null;
let fixture: ResponseTimeFixture | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function requireFixture(): ResponseTimeFixture {
  if (!fixture) throw new Error("The response-time fixture was not created.");

  return fixture;
}

function assertOk<T>(result: Result<T>, label: string): T {
  if (!result.ok) {
    throw new Error(`${label}: ${result.error.code} ${result.error.message}`);
  }

  return result.data;
}

describe("AC-UMUM.04 concurrent capacity profile", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
    fixture = await createResponseTimeFixture(resolved.id);
  }, 180_000);

  afterAll(async () => {
    if (administrator && fixture) {
      await removeResponseTimeFixture(administrator.id, fixture);
    }

    await closeDatabase();
  }, 180_000);

  it("AC-UMUM.04 profiles 200 concurrent readers within the 2 second target", async () => {
    const actor = requireAdministrator();
    const data = requireFixture();

    const summary = await measureConcurrentOperations({
      name: `${concurrentUsers} concurrent class list and detail reads`,
      thresholdMs: standardTargetMs,
      userCount: concurrentUsers,
      operation: async () => {
        assertOk(
          await classesDataService.listClasses(actor, { page: 1, limit: 25 }),
          "concurrent class list",
        );
        assertOk(
          await classesDataService.getClassContext(actor, data.primaryClassId),
          "concurrent class detail",
        );
      },
    });

    printTimingSummaries([summary]);
    assertNoErrors(summary);
    expect(summary.sampleCount).toBe(concurrentUsers);
    expect(summary.p95Ms).toBeLessThan(standardTargetMs);
  }, 180_000);
});
