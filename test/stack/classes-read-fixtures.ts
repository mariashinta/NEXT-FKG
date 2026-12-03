import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";

export type ClassesReadFixture = {
  programId: string;
  otherProgramId: string;
  semesterId: string;
  otherSemesterId: string;
  courseId: string;
  otherCourseId: string;
  lecturerIds: string[];
  studentIds: string[];
  classIds: string[];
};

export async function createClassesReadFixture(
  administrator: Administrator,
): Promise<ClassesReadFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const startYear = 1000 + (Number.parseInt(suffix.slice(0, 4), 16) % 8000);

  const fixture = {
    programId: randomUUID(),
    otherProgramId: randomUUID(),
    semesterId: randomUUID(),
    otherSemesterId: randomUUID(),
    courseId: randomUUID(),
    otherCourseId: randomUUID(),
    lecturerIds: [randomUUID(), randomUUID(), randomUUID()],
    studentIds: [randomUUID(), randomUUID(), randomUUID()],
    classIds: [],
  };

  await withIdentityRlsContext(administrator.id, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES
        (${fixture.programId}, ${`S2-${suffix}`}, 'Program Daftar Kelas Uji', 'S2', 30),
        (${fixture.otherProgramId}, ${`S3-${suffix}`}, 'Program Daftar Lain Uji', 'S3', 20)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (
        id, tahun_mulai, tahun_selesai, semester, is_active
      ) VALUES
        (${fixture.semesterId}, ${startYear}, ${startYear + 1}, 'Ganjil', true),
        (${fixture.otherSemesterId}, ${startYear + 2}, ${startYear + 3}, 'Genap', true)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES
        (${fixture.courseId}, ${`MK-${suffix}`}, 'Mata Kuliah Daftar Uji', ${fixture.programId}),
        (${fixture.otherCourseId}, ${`MX-${suffix}`}, 'Mata Kuliah Daftar Lain Uji', ${fixture.otherProgramId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
      VALUES
        (${fixture.lecturerIds[0]}, ${`198${suffix}01`}, 'Dosen PJMK Uji', 'Konservasi', true),
        (${fixture.lecturerIds[1]}, ${`198${suffix}02`}, 'Dosen Pengampu A Uji', 'Konservasi', true),
        (${fixture.lecturerIds[2]}, ${`198${suffix}03`}, 'Dosen Pengampu B Uji', 'Konservasi', true)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id, status)
      VALUES
        (${fixture.studentIds[0]}, ${`042${suffix}01`}, 'Mahasiswa Aktif A Uji', ${startYear}, ${fixture.programId}, 'aktif'),
        (${fixture.studentIds[1]}, ${`042${suffix}02`}, 'Mahasiswa Aktif B Uji', ${startYear}, ${fixture.programId}, 'aktif'),
        (${fixture.studentIds[2]}, ${`042${suffix}03`}, 'Mahasiswa Nonaktif Uji', ${startYear}, ${fixture.programId}, 'aktif')
    `);
  });

  return fixture;
}

export async function addClassSummaryRows(
  administrator: Administrator,
  fixture: ClassesReadFixture,
  classId: string,
): Promise<void> {
  const [pjmkId, firstLecturerId, secondLecturerId] = fixture.lecturerIds;
  const [firstStudentId, secondStudentId, inactiveStudentId] = fixture.studentIds;

  if (!pjmkId || !firstLecturerId || !secondLecturerId) {
    throw new Error("Lecturer fixtures must be available.");
  }

  if (!firstStudentId || !secondStudentId || !inactiveStudentId) {
    throw new Error("Student fixtures must be available.");
  }

  await withIdentityRlsContext(administrator.id, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
      VALUES
        (${classId}, ${pjmkId}, 'pjmk'),
        (${classId}, ${firstLecturerId}, 'pengampu'),
        (${classId}, ${secondLecturerId}, 'pengampu')
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id, is_active)
      VALUES
        (${classId}, ${firstStudentId}, true),
        (${classId}, ${secondStudentId}, true),
        (${classId}, ${inactiveStudentId}, false)
    `);
  });
}

export async function removeClassesReadFixture(
  administrator: Administrator,
  fixture: ClassesReadFixture,
): Promise<void> {
  await withIdentityRlsContext(administrator.id, async (transaction) => {
    for (const classId of fixture.classIds) {
      await transaction.execute(
        sql`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${classId}`,
      );
      await transaction.execute(sql`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${classId}`);
      await transaction.execute(sql`DELETE FROM academic.kelas WHERE id = ${classId}`);
    }

    await transaction.execute(
      sql`DELETE FROM academic.mahasiswa WHERE id IN (${sql.join(
        fixture.studentIds.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.dosen WHERE id IN (${sql.join(
        fixture.lecturerIds.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.mata_kuliah WHERE id IN (${fixture.courseId}, ${fixture.otherCourseId})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.tahun_ajaran WHERE id IN (${fixture.semesterId}, ${fixture.otherSemesterId})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.program_studi WHERE id IN (${fixture.programId}, ${fixture.otherProgramId})`,
    );
  });
}
