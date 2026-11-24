import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";

export type CourseFixture = {
  programId: string;
  otherProgramId: string;
  firstSemesterId: string;
  secondSemesterId: string;
  courseId: string;
  otherCourseId: string;
  classId: string;
  courseCode: string;
};

export async function createCourseFixture(administrator: Administrator): Promise<CourseFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const startYear = 1900 + (Number.parseInt(suffix.slice(0, 4), 16) % 8000);

  const fixture = {
    programId: randomUUID(),
    otherProgramId: randomUUID(),
    firstSemesterId: randomUUID(),
    secondSemesterId: randomUUID(),
    courseId: randomUUID(),
    otherCourseId: randomUUID(),
    classId: randomUUID(),
    courseCode: `MK-${suffix}`,
  };

  await withIdentityRlsContext(administrator.id, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES
        (${fixture.programId}, ${`PS-${suffix}`}, 'Prodi Mata Kuliah Uji', 'S2', 30),
        (${fixture.otherProgramId}, ${`PSX-${suffix}`}, 'Prodi Lain Uji', 'S3', 20)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (
        id, tahun_mulai, tahun_selesai, semester, is_active
      ) VALUES
        (${fixture.firstSemesterId}, ${startYear}, ${startYear + 1}, 'Ganjil', false),
        (${fixture.secondSemesterId}, ${startYear}, ${startYear + 1}, 'Genap', false)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES
        (${fixture.courseId}, ${fixture.courseCode}, 'Mata Kuliah Berkelas', ${fixture.programId}),
        (${fixture.otherCourseId}, ${`MX-${suffix}`}, 'Mata Kuliah Prodi Lain', ${fixture.otherProgramId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${fixture.classId}, ${fixture.courseId}, ${fixture.firstSemesterId},
        ${fixture.programId}, ${startYear}, ${`Kelas Uji ${suffix}`}
      )
    `);
  });

  return fixture;
}

export async function removeCourseFixture(
  administrator: Administrator,
  fixture: CourseFixture,
): Promise<void> {
  await withIdentityRlsContext(administrator.id, async (transaction) => {
    await transaction.execute(sql`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`);
    await transaction.execute(
      sql`DELETE FROM academic.mata_kuliah WHERE program_studi_id IN (${fixture.programId}, ${fixture.otherProgramId})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.tahun_ajaran WHERE id IN (${fixture.firstSemesterId}, ${fixture.secondSemesterId})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.program_studi WHERE id IN (${fixture.programId}, ${fixture.otherProgramId})`,
    );
  });
}
