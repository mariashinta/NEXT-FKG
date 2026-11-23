import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createSemesterService } from "@/modules/master-data/semester-service";
import { PostgresSemesterRepository } from "@/modules/master-data/postgres-semester-repository";
import type { SemesterDto } from "@/modules/master-data/types";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createQaAdministratorId } from "./master-data-fixtures";

const service = createSemesterService(new PostgresSemesterRepository());
let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function uniqueStartYear(): number {
  return 1900 + (Number.parseInt(randomUUID().slice(0, 4), 16) % 8000);
}

async function createSemester(
  startYear: number,
  term: "Ganjil" | "Genap",
  active: boolean,
): Promise<SemesterDto> {
  const result = await service.create(requireAdministrator(), {
    startYear,
    endYear: startYear + 1,
    term,
    active,
  });

  if (!result.ok) throw new Error(`Could not create semester: ${result.error.code}`);

  return result.data;
}

async function removeSemester(id: string): Promise<void> {
  const result = await service.remove(requireAdministrator(), id);

  expect(result).toEqual({ ok: true, data: { id } });
}

describe("Semester service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-002.01 creates a semester with the selected status and returns it from reads", async () => {
    const startYear = uniqueStartYear();
    const created = await createSemester(startYear, "Genap", false);

    try {
      const detail = await service.get(requireAdministrator(), created.id);
      const listed = await service.list(requireAdministrator(), { active: false, limit: 100 });

      expect(created).toMatchObject({
        startYear,
        endYear: startYear + 1,
        term: "Genap",
        active: false,
      });
      expect(detail).toEqual({ ok: true, data: created });
      expect(listed).toMatchObject({
        ok: true,
        data: { items: expect.arrayContaining([expect.objectContaining({ id: created.id })]) },
      });
    } finally {
      await removeSemester(created.id);
    }
  });

  it("AC-MD-002.02 activates the selected semester for class creation", async () => {
    const created = await createSemester(uniqueStartYear(), "Ganjil", false);

    try {
      const activated = await service.setSemesterActive(requireAdministrator(), created.id, true);
      const detail = await service.get(requireAdministrator(), created.id);
      const options = await service.activeSemesters(requireAdministrator());

      expect(activated).toMatchObject({ ok: true, data: { id: created.id, active: true } });
      expect(detail).toMatchObject({ ok: true, data: { id: created.id, active: true } });
      expect(options).toMatchObject({
        ok: true,
        data: expect.arrayContaining([expect.objectContaining({ id: created.id, active: true })]),
      });
    } finally {
      await removeSemester(created.id);
    }
  });

  it("AC-MD-002.03 keeps an earlier active semester when another is activated", async () => {
    const startYear = uniqueStartYear();
    const first = await createSemester(startYear, "Ganjil", true);
    const second = await createSemester(startYear, "Genap", false);

    try {
      const activated = await service.setSemesterActive(requireAdministrator(), second.id, true);
      const activeSemesters = await service.activeSemesters(requireAdministrator());

      expect(activated).toMatchObject({ ok: true, data: { id: second.id, active: true } });
      expect(activeSemesters).toMatchObject({
        ok: true,
        data: expect.arrayContaining([
          expect.objectContaining({ id: first.id, active: true }),
          expect.objectContaining({ id: second.id, active: true }),
        ]),
      });

      if (!activeSemesters.ok) return;

      const firstIndex = activeSemesters.data.findIndex((semester) => semester.id === first.id);
      const secondIndex = activeSemesters.data.findIndex((semester) => semester.id === second.id);

      expect(firstIndex).toBeLessThan(secondIndex);
    } finally {
      await removeSemester(first.id);
      await removeSemester(second.id);
    }
  });

  it("maps a duplicate academic year and term to CONFLICT", async () => {
    const actor = requireAdministrator();
    const startYear = uniqueStartYear();
    await createSemester(startYear, "Ganjil", false);

    try {
      const duplicate = await service.create(actor, {
        startYear,
        endYear: startYear + 1,
        term: "Ganjil",
      });

      expect(duplicate).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    } finally {
      await withIdentityRlsContext(actor.id, async (transaction) => {
        await transaction.execute(sql`
          DELETE FROM academic.tahun_ajaran
          WHERE tahun_mulai = ${startYear} AND semester = 'Ganjil'
        `);
      });
    }
  });

  it("supports semester updates and removes an unreferenced semester", async () => {
    const startYear = uniqueStartYear();
    const created = await createSemester(startYear, "Ganjil", false);

    try {
      const invalidUpdate = await service.update(requireAdministrator(), created.id, {
        startYear: startYear + 1,
      });

      const unchanged = await service.get(requireAdministrator(), created.id);

      const updated = await service.update(requireAdministrator(), created.id, {
        startYear: startYear + 1,
        endYear: startYear + 2,
        term: "Genap",
      });

      const removed = await service.remove(requireAdministrator(), created.id);

      const detail = await service.get(requireAdministrator(), created.id);

      expect(invalidUpdate).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
      expect(unchanged).toMatchObject({
        ok: true,
        data: { id: created.id, startYear, endYear: startYear + 1 },
      });
      expect(updated).toMatchObject({
        ok: true,
        data: { id: created.id, startYear: startYear + 1, endYear: startYear + 2, term: "Genap" },
      });
      expect(removed).toEqual({ ok: true, data: { id: created.id } });
      expect(detail).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    } finally {
      await service.remove(requireAdministrator(), created.id);
    }
  });
});
