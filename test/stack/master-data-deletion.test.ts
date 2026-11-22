import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase, getDatabase } from "@/server/db/database";
import {
  createQaAdministratorId,
  expectFixtureRetained,
  expectPostgresError,
  withMasterDataFixture,
} from "./master-data-fixtures";

let administratorId: string;

describe("master data deletion constraints", () => {
  beforeAll(async () => {
    administratorId = await createQaAdministratorId();
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-001.04 rejects deleting a program study referenced by class history", async () => {
    expect.assertions(3);

    const [table] = await getDatabase().execute<{ exists: boolean }>(sql`
      SELECT to_regclass('academic.program_studi') IS NOT NULL AS exists
    `);

    expect(table?.exists).toBe(true);

    await withMasterDataFixture(administratorId, async (transaction, ids) => {
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await savepoint.execute(
          sql`DELETE FROM academic.program_studi WHERE id = ${ids.programStudiId}`,
        );
      });
      await expectFixtureRetained(transaction, ids);
    });
  });

  it("AC-MD-002.04 rejects deleting a semester that still has a class", async () => {
    expect.assertions(2);

    await withMasterDataFixture(administratorId, async (transaction, ids) => {
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await savepoint.execute(
          sql`DELETE FROM academic.tahun_ajaran WHERE id = ${ids.tahunAjaranId}`,
        );
      });
      await expectFixtureRetained(transaction, ids);
    });
  });

  it("AC-MD-003.04 rejects deleting a course used by a class", async () => {
    expect.assertions(2);

    await withMasterDataFixture(administratorId, async (transaction, ids) => {
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await savepoint.execute(
          sql`DELETE FROM academic.mata_kuliah WHERE id = ${ids.mataKuliahId}`,
        );
      });
      await expectFixtureRetained(transaction, ids);
    });
  });

  it("AC-MD-004.04 rejects deleting a student recorded in class history", async () => {
    expect.assertions(2);

    await withMasterDataFixture(administratorId, async (transaction, ids) => {
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await savepoint.execute(sql`DELETE FROM academic.mahasiswa WHERE id = ${ids.mahasiswaId}`);
      });
      await expectFixtureRetained(transaction, ids);
    });
  });

  it("AC-MD-006.04 rejects deleting a lecturer with a class assignment", async () => {
    expect.assertions(2);

    await withMasterDataFixture(administratorId, async (transaction, ids) => {
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await savepoint.execute(sql`DELETE FROM academic.dosen WHERE id = ${ids.dosenId}`);
      });
      await expectFixtureRetained(transaction, ids);
    });
  });
});
