import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { closeDatabase } from "@/server/db/database";
import { courseDataService } from "@/server/master-data";
import { createQaAdministratorId } from "./master-data-fixtures";
import { measureOperation, summarizeTiming, type TimingSummary } from "./performance-metrics";
import { createResponseTimeFixture, type ResponseTimeFixture } from "./response-time-fixtures";
import { removeResponseTimeFixture } from "./response-time-fixture-cleanup";
import {
  createAuthenticatedAppClient,
  type AuthenticatedAppClient,
} from "./app-performance-client";
import { assertOk, assertSummaries, saveGradeThroughAction } from "./response-time-app-helpers";

const standardTargetMs = 2_000;
const readIterations = 10;
const writeIterations = 10;

let administrator: Administrator | null = null;
let fixture: ResponseTimeFixture | null = null;
let app: AuthenticatedAppClient | null = null;
let coursePrefix = "";
const pendingCourseIds = new Set<string>();

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function requireFixture(): ResponseTimeFixture {
  if (!fixture) throw new Error("The response-time fixture was not created.");

  return fixture;
}

function requireApp(): AuthenticatedAppClient {
  if (!app) throw new Error("The test application client was not created.");

  return app;
}

function pagePaths(classId: string): string[] {
  return [
    "/dashboard",
    "/kelas",
    "/master-data/mata-kuliah",
    "/master-data/program-studi",
    `/kelas/${classId}`,
    `/kelas/${classId}/nilai`,
    "/arsip/verifikasi",
  ];
}

describe("AC-UMUM.04 application response times", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
    coursePrefix = `PERF-${randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
    fixture = await createResponseTimeFixture(resolved.id);
    app = await createAuthenticatedAppClient();

    for (const path of pagePaths(fixture.primaryClassId)) {
      await app.getPage(path);
    }
  }, 300_000);

  afterAll(async () => {
    if (administrator) {
      if (coursePrefix) {
        const listed = await courseDataService.list(administrator, {
          page: 1,
          limit: 100,
          search: coursePrefix,
        });

        if (listed.ok) {
          for (const course of listed.data.items) {
            if (course.code.startsWith(coursePrefix)) pendingCourseIds.add(course.id);
          }
        }

        for (const id of pendingCourseIds) {
          await courseDataService.remove(administrator, id);
        }
      }

      if (fixture) await removeResponseTimeFixture(administrator.id, fixture);
    }

    await closeDatabase();
  }, 300_000);

  it("AC-UMUM.04 keeps authenticated page reads within the 2 second target", async () => {
    const data = requireFixture();
    const client = requireApp();

    const paths = pagePaths(data.primaryClassId);

    const summaries: TimingSummary[] = [];

    for (const path of paths) {
      summaries.push(
        await measureOperation({
          name: `page ${path}`,
          thresholdMs: standardTargetMs,
          iterations: readIterations,
          warmupIterations: 3,
          operation: async () => {
            const page = await client.getPage(path);

            if (page.status !== 200) throw new Error(`${path}: HTTP ${page.status}`);

            if (page.bytes === 0) throw new Error(`${path}: empty response body`);
          },
        }),
      );
    }

    assertSummaries(summaries);
    expect(summaries).toHaveLength(paths.length);
  }, 300_000);

  it("AC-UMUM.04 keeps Server Action CRUD writes within the 2 second target", async () => {
    const actor = requireAdministrator();
    const data = requireFixture();
    const client = requireApp();
    const createdCodes: string[] = [];

    const createSummary = await measureOperation({
      name: "course create action",
      thresholdMs: standardTargetMs,
      iterations: writeIterations,
      operation: async (iteration) => {
        const code = `${coursePrefix}-${iteration}`;
        createdCodes.push(code);

        const result = await client.invokeAction("createCourseAction", "/master-data/mata-kuliah", [
          { code, name: `Mata Kuliah Performa ${iteration}`, programId: data.primaryProgramId },
        ]);

        if (result.status !== 200) throw new Error(`course create: HTTP ${result.status}`);
      },
    });

    const listed = assertOk(
      await courseDataService.list(actor, { page: 1, limit: 100, search: coursePrefix }),
      "list created courses",
    );

    const createdCourses = listed.items.filter((course) => createdCodes.includes(course.code));

    for (const course of createdCourses) pendingCourseIds.add(course.id);

    expect(createdCourses).toHaveLength(writeIterations);

    const createdIds = createdCourses.map((course) => course.id);

    const updateSummary = await measureOperation({
      name: "course update action",
      thresholdMs: standardTargetMs,
      iterations: writeIterations,
      operation: async (iteration) => {
        const id = createdIds[iteration];

        if (!id) throw new Error("The course to update was not created.");

        const result = await client.invokeAction("updateCourseAction", "/master-data/mata-kuliah", [
          id,
          { name: `Mata Kuliah Performa ${iteration} diperbarui` },
        ]);

        if (result.status !== 200) throw new Error(`course update: HTTP ${result.status}`);
      },
    });

    const removeSummary = await measureOperation({
      name: "course remove action",
      thresholdMs: standardTargetMs,
      iterations: writeIterations,
      operation: async (iteration) => {
        const id = createdIds[iteration];

        if (!id) throw new Error("The course to remove was not created.");

        const result = await client.invokeAction("removeCourseAction", "/master-data/mata-kuliah", [
          id,
        ]);

        if (result.status !== 200) throw new Error(`course remove: HTTP ${result.status}`);
      },
    });

    assertSummaries([createSummary, updateSummary, removeSummary]);

    const remaining = assertOk(
      await courseDataService.list(actor, { page: 1, limit: 100, search: coursePrefix }),
      "list remaining courses",
    );

    expect(remaining.items.filter((course) => createdIds.includes(course.id))).toHaveLength(0);
  }, 300_000);

  it("AC-UMUM.04 keeps Server Action grade writes within the 2 second target", async () => {
    const actor = requireAdministrator();
    const data = requireFixture();
    const client = requireApp();
    const durationsMs: number[] = [];
    const errorMessages: string[] = [];

    for (let iteration = 0; iteration < writeIterations; iteration += 1) {
      try {
        durationsMs.push(await saveGradeThroughAction(client, actor, data.primaryClassId));
      } catch (error) {
        errorMessages.push(error instanceof Error ? error.message : String(error));
      }
    }

    assertSummaries([
      summarizeTiming({
        name: "grade save action",
        thresholdMs: standardTargetMs,
        durationsMs,
        errorMessages,
      }),
    ]);
    expect(durationsMs).toHaveLength(writeIterations);
  }, 300_000);
});
