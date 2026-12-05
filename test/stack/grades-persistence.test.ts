import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase, type DatabaseTransaction } from "@/server/db/database";
import {
  createQaAdministratorId,
  expectPostgresError,
  type FixtureIds,
  withMasterDataFixture,
} from "./master-data-fixtures";

let administratorId: string;

type Grade = {
  method: "angka" | "huruf";
  numeric: number | null;
  letter: "A" | "B+" | "B" | "C+" | "C" | "D" | "E";
  revision?: number;
};

async function insertGrade(
  transaction: DatabaseTransaction,
  ids: FixtureIds,
  grade: Grade,
  studentId = ids.mahasiswaId,
  inputBy = administratorId,
): Promise<void> {
  if (grade.revision === undefined) {
    await transaction.execute(sql`
      INSERT INTO academic.nilai (
        kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by
      ) VALUES (
        ${ids.kelasId}, ${studentId}, ${grade.method}::academic.metode_nilai,
        ${grade.numeric}, ${grade.letter}::academic.nilai_huruf, ${inputBy}
      )
    `);

    return;
  }

  await transaction.execute(sql`
    INSERT INTO academic.nilai (
      kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision
    ) VALUES (
      ${ids.kelasId}, ${studentId}, ${grade.method}::academic.metode_nilai,
      ${grade.numeric}, ${grade.letter}::academic.nilai_huruf,
      ${inputBy}, ${grade.revision}
    )
  `);
}

async function withGradeFixture<Result>(
  operation: (transaction: DatabaseTransaction, ids: FixtureIds) => Promise<Result>,
): Promise<Result> {
  return withMasterDataFixture(administratorId, async (transaction, ids) => {
    try {
      return await operation(transaction, ids);
    } finally {
      await transaction.execute(sql`DELETE FROM academic.nilai WHERE kelas_id = ${ids.kelasId}`);
    }
  });
}

describe("grade database persistence", () => {
  beforeAll(async () => {
    administratorId = await createQaAdministratorId();
  });

  afterAll(async () => closeDatabase());

  it("AC-OP-003.03 stores zero as a numeric grade", async () => {
    await withGradeFixture(async (transaction, ids) => {
      await insertGrade(transaction, ids, { method: "angka", numeric: 0, letter: "E" });

      const [saved] = await transaction.execute<{
        method: string;
        numeric: string;
        letter: string;
        revision: number;
      }>(sql`
        SELECT metode_input AS method, nilai_angka::text AS numeric,
          nilai_huruf AS letter, revision
        FROM academic.nilai
        WHERE kelas_id = ${ids.kelasId} AND mahasiswa_id = ${ids.mahasiswaId}
      `);

      expect(saved).toEqual({ method: "angka", numeric: "0.00", letter: "E", revision: 1 });
    });
  });

  it("AC-OP-003.07 stores a direct letter without a numeric grade", async () => {
    await withGradeFixture(async (transaction, ids) => {
      await insertGrade(transaction, ids, { method: "huruf", numeric: null, letter: "B+" });

      const [saved] = await transaction.execute<{
        method: string;
        numeric: string | null;
        letter: string;
        inputBy: string;
        revision: number;
      }>(sql`
        SELECT metode_input AS method, nilai_angka::text AS numeric,
          nilai_huruf AS letter, input_by AS "inputBy", revision
        FROM academic.nilai
        WHERE kelas_id = ${ids.kelasId} AND mahasiswa_id = ${ids.mahasiswaId}
      `);

      expect(saved).toEqual({
        method: "huruf",
        numeric: null,
        letter: "B+",
        inputBy: administratorId,
        revision: 1,
      });
    });
  });

  it("AC-OP-003.05 retains a saved grade when its roster member becomes inactive", async () => {
    await withGradeFixture(async (transaction, ids) => {
      await insertGrade(transaction, ids, { method: "angka", numeric: 85, letter: "A" });

      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await insertGrade(savepoint, ids, { method: "angka", numeric: 84, letter: "B+" });
      });

      await transaction.execute(sql`
        UPDATE academic.kelas_mahasiswa
        SET is_active = false
        WHERE kelas_id = ${ids.kelasId} AND mahasiswa_id = ${ids.mahasiswaId}
      `);

      const [saved] = await transaction.execute<{
        isActive: boolean;
        method: string;
        numeric: string;
        letter: string;
      }>(sql`
        SELECT roster.is_active AS "isActive", grade.metode_input AS method,
          grade.nilai_angka::text AS numeric, grade.nilai_huruf AS letter
        FROM academic.nilai AS grade
        JOIN academic.kelas_mahasiswa AS roster
          ON roster.kelas_id = grade.kelas_id AND roster.mahasiswa_id = grade.mahasiswa_id
        WHERE grade.kelas_id = ${ids.kelasId} AND grade.mahasiswa_id = ${ids.mahasiswaId}
      `);

      expect(saved).toEqual({ isActive: false, method: "angka", numeric: "85.00", letter: "A" });
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await savepoint.execute(sql`
          DELETE FROM academic.kelas_mahasiswa
          WHERE kelas_id = ${ids.kelasId} AND mahasiswa_id = ${ids.mahasiswaId}
        `);
      });
    });
  });

  it("AC-OP-003.04 enforces grade constraints and roster membership", async () => {
    expect.assertions(7);

    await withGradeFixture(async (transaction, ids) => {
      await expectPostgresError(transaction, "23514", async (savepoint) => {
        await insertGrade(savepoint, ids, { method: "angka", numeric: 0, letter: "A" });
      });
      await expectPostgresError(transaction, "23514", async (savepoint) => {
        await insertGrade(savepoint, ids, { method: "angka", numeric: 100.01, letter: "A" });
      });
      await expectPostgresError(transaction, "23514", async (savepoint) => {
        await insertGrade(savepoint, ids, { method: "angka", numeric: null, letter: "A" });
      });
      await expectPostgresError(transaction, "23514", async (savepoint) => {
        await insertGrade(savepoint, ids, { method: "huruf", numeric: 85, letter: "A" });
      });
      await expectPostgresError(transaction, "23514", async (savepoint) => {
        await insertGrade(savepoint, ids, {
          method: "angka",
          numeric: 85,
          letter: "A",
          revision: 0,
        });
      });
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await insertGrade(
          savepoint,
          ids,
          { method: "huruf", numeric: null, letter: "A" },
          randomUUID(),
        );
      });
      await expectPostgresError(transaction, "23503", async (savepoint) => {
        await insertGrade(
          savepoint,
          ids,
          { method: "huruf", numeric: null, letter: "A" },
          ids.mahasiswaId,
          randomUUID(),
        );
      });
    });
  });

  it("SEC-04 restricts grade rows to an administrator transaction context", async () => {
    await withGradeFixture(async (transaction, ids) => {
      const secondStudentId = randomUUID();
      const secondStudentNim = `G${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;

      await insertGrade(transaction, ids, { method: "huruf", numeric: null, letter: "C+" });
      await transaction.execute(sql`
        INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
        VALUES (
          ${secondStudentId}, ${secondStudentNim}, 'Mahasiswa RLS Uji',
          ${ids.tahunMulai}, ${ids.programStudiId}
        )
      `);
      await transaction.execute(sql`
        INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
        VALUES (${ids.kelasId}, ${secondStudentId})
      `);

      try {
        await transaction.execute(sql`SELECT set_config('app.user_id', '', true)`);

        const [withoutContext] = await transaction.execute<{ total: number }>(sql`
          SELECT count(*)::int AS total FROM academic.nilai WHERE kelas_id = ${ids.kelasId}
        `);

        expect(withoutContext.total).toBe(0);
        await expectPostgresError(transaction, "42501", async (savepoint) => {
          await insertGrade(
            savepoint,
            ids,
            { method: "huruf", numeric: null, letter: "B" },
            secondStudentId,
          );
        });

        await transaction.execute(sql`SELECT set_config('app.user_id', ${randomUUID()}, true)`);

        const [withoutAdministrator] = await transaction.execute<{ total: number }>(sql`
          SELECT count(*)::int AS total FROM academic.nilai WHERE kelas_id = ${ids.kelasId}
        `);

        expect(withoutAdministrator.total).toBe(0);
      } finally {
        await transaction.execute(sql`SELECT set_config('app.user_id', ${administratorId}, true)`);
        await transaction.execute(sql`
          DELETE FROM academic.kelas_mahasiswa
          WHERE kelas_id = ${ids.kelasId} AND mahasiswa_id = ${secondStudentId}
        `);
        await transaction.execute(
          sql`DELETE FROM academic.mahasiswa WHERE id = ${secondStudentId}`,
        );
      }

      const [retained] = await transaction.execute<{ total: number }>(sql`
        SELECT count(*)::int AS total FROM academic.nilai WHERE kelas_id = ${ids.kelasId}
      `);

      expect(retained.total).toBe(1);
    });
  });
});
