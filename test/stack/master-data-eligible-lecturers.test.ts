import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createLecturerService } from "@/modules/master-data/lecturer-service";
import { PostgresLecturerRepository } from "@/modules/master-data/postgres-lecturer-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createQaAdministratorId } from "./master-data-fixtures";

const service = createLecturerService(new PostgresLecturerRepository());
let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function uniqueNip(): string {
  return `D${randomUUID().replaceAll("-", "").slice(0, 17)}`;
}

async function createLecturer(nip: string, department: string, active = true): Promise<string> {
  const result = await service.create(requireAdministrator(), {
    nip,
    name: `Dosen ${nip}`,
    department,
    active,
  });

  if (!result.ok) throw new Error(`Could not create lecturer: ${result.error.code}`);

  return result.data.id;
}

async function cleanupLecturer(id: string): Promise<void> {
  await withIdentityRlsContext(requireAdministrator().id, (transaction) =>
    transaction.execute(sql`DELETE FROM academic.dosen WHERE id = ${id}`),
  );
}

describe("eligibleLecturers service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("filters active lecturers by department and search with stable pagination", async () => {
    const department = `Departemen ${randomUUID().slice(0, 8)}`;
    const nipPrefix = `D${randomUUID().replaceAll("-", "").slice(0, 12)}`;
    const firstNip = `${nipPrefix}0001`;
    const secondNip = `${nipPrefix}0002`;
    const firstId = await createLecturer(firstNip, department);
    const secondId = await createLecturer(secondNip, department);
    const inactiveId = await createLecturer(uniqueNip(), department, false);
    const otherDepartmentId = await createLecturer(uniqueNip(), `${department} Lain`);

    try {
      const firstPage = await service.eligibleLecturers(requireAdministrator(), {
        department,
        search: "dosen",
        page: 1,
        limit: 1,
      });

      const secondPage = await service.eligibleLecturers(requireAdministrator(), {
        department,
        search: "dosen",
        page: 2,
        limit: 1,
      });

      const matchingSearch = await service.eligibleLecturers(requireAdministrator(), {
        department,
        search: firstNip,
      });

      expect(firstPage).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: firstId })], page: 1, limit: 1, total: 2 },
      });
      expect(secondPage).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: secondId })], page: 2, limit: 1, total: 2 },
      });
      expect(matchingSearch).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: firstId, nip: firstNip })], total: 1 },
      });
      expect(JSON.stringify([firstPage, secondPage])).not.toContain(inactiveId);
      expect(JSON.stringify([firstPage, secondPage])).not.toContain(otherDepartmentId);
    } finally {
      await cleanupLecturer(firstId);
      await cleanupLecturer(secondId);
      await cleanupLecturer(inactiveId);
      await cleanupLecturer(otherDepartmentId);
    }
  });
});
