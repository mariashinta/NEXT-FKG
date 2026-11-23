import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createSemesterService } from "@/modules/master-data/semester-service";
import { PostgresSemesterRepository } from "@/modules/master-data/postgres-semester-repository";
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

describe("Semester references", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-002.04 maps a class reference to MASTER_IN_USE and retains the class", async () => {
    const actor = requireAdministrator();

    const ids = {
      programId: randomUUID(),
      semesterId: randomUUID(),
      courseId: randomUUID(),
      classId: randomUUID(),
      year: uniqueStartYear(),
    };

    try {
      await withIdentityRlsContext(actor.id, async (transaction) => {
        await transaction.execute(sql`
          INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
          VALUES (${ids.programId}, ${`PS-${randomUUID().slice(0, 8)}`}, 'Prodi Uji', 'S2', 30)
        `);
        await transaction.execute(sql`
          INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
          VALUES (${ids.semesterId}, ${ids.year}, ${ids.year + 1}, 'Ganjil')
        `);
        await transaction.execute(sql`
          INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
          VALUES (${ids.courseId}, ${`MK-${randomUUID().slice(0, 8)}`}, 'Mata Kuliah Uji', ${ids.programId})
        `);
        await transaction.execute(sql`
          INSERT INTO academic.kelas (
            id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
          ) VALUES (
            ${ids.classId}, ${ids.courseId}, ${ids.semesterId}, ${ids.programId},
            ${ids.year}, 'Kelas Semester Uji'
          )
        `);
      });

      const result = await service.remove(actor, ids.semesterId);

      expect(result).toMatchObject({ ok: false, error: { code: "MASTER_IN_USE" } });

      await withIdentityRlsContext(actor.id, async (transaction) => {
        const [semester] = await transaction.execute<{ present: boolean }>(sql`
          SELECT EXISTS (
            SELECT 1 FROM academic.tahun_ajaran WHERE id = ${ids.semesterId}
          ) AS present
        `);

        const [classRecord] = await transaction.execute<{ present: boolean }>(sql`
          SELECT EXISTS (
            SELECT 1 FROM academic.kelas WHERE id = ${ids.classId}
          ) AS present
        `);

        expect(semester?.present).toBe(true);
        expect(classRecord?.present).toBe(true);
      });
    } finally {
      await withIdentityRlsContext(actor.id, async (transaction) => {
        await transaction.execute(sql`DELETE FROM academic.kelas WHERE id = ${ids.classId}`);
        await transaction.execute(sql`DELETE FROM academic.mata_kuliah WHERE id = ${ids.courseId}`);
        await transaction.execute(
          sql`DELETE FROM academic.tahun_ajaran WHERE id = ${ids.semesterId}`,
        );
        await transaction.execute(
          sql`DELETE FROM academic.program_studi WHERE id = ${ids.programId}`,
        );
      });
    }
  });
});
