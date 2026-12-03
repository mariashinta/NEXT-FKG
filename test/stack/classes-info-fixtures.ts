import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";

export type ClassesInfoFixture = {
  programId: string;
  otherProgramId: string;
  activeSemesterId: string;
  inactiveSemesterId: string;
  courseId: string;
  otherCourseId: string;
  suffix: string;
};

export async function createClassesInfoFixture(
  administrator: Administrator,
): Promise<ClassesInfoFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const startYear = 1000 + (Number.parseInt(suffix.slice(0, 4), 16) % 8000);

  const fixture = {
    programId: randomUUID(),
    otherProgramId: randomUUID(),
    activeSemesterId: randomUUID(),
    inactiveSemesterId: randomUUID(),
    courseId: randomUUID(),
    otherCourseId: randomUUID(),
    suffix,
  };

  await withIdentityRlsContext(administrator.id, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES
        (${fixture.programId}, ${`S2-${suffix}`}, 'Program Kelas Uji', 'S2', 30),
        (${fixture.otherProgramId}, ${`PPDGS-${suffix}`}, 'Program Kelas Lain Uji', 'PPDGS', 20)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (
        id, tahun_mulai, tahun_selesai, semester, is_active
      ) VALUES
        (${fixture.activeSemesterId}, ${startYear}, ${startYear + 1}, 'Ganjil', true),
        (${fixture.inactiveSemesterId}, ${startYear}, ${startYear + 1}, 'Genap', false)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES
        (${fixture.courseId}, ${`MK-${suffix}`}, 'Mata Kuliah Kelas Uji', ${fixture.programId}),
        (${fixture.otherCourseId}, ${`MX-${suffix}`}, 'Mata Kuliah Kelas Lain Uji', ${fixture.otherProgramId})
    `);
  });

  return fixture;
}

export async function removeClassesInfoFixture(
  administrator: Administrator,
  fixture: ClassesInfoFixture,
  classIds: string[],
): Promise<void> {
  await withIdentityRlsContext(administrator.id, async (transaction) => {
    for (const classId of classIds) {
      await transaction.execute(sql`DELETE FROM academic.kelas WHERE id = ${classId}`);
    }

    await transaction.execute(
      sql`DELETE FROM academic.mata_kuliah WHERE id IN (${fixture.courseId}, ${fixture.otherCourseId})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.tahun_ajaran WHERE id IN (${fixture.activeSemesterId}, ${fixture.inactiveSemesterId})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.program_studi WHERE id IN (${fixture.programId}, ${fixture.otherProgramId})`,
    );
  });
}
