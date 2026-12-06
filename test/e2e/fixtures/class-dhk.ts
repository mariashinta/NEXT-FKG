import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type DhkFixture = {
  classId: string;
  className: string;
  programId: string;
  semesterId: string;
  courseId: string;
  studentIds: string[];
  studentNames: string[];
  studentNims: string[];
  lecturerIds: [string, string];
  lecturerNames: [string, string];
  suffix: string;
};

export function createDhkFixture(studentCount = 2): DhkFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  return {
    classId: randomUUID(),
    className: `Kelas DHK ${suffix}`,
    programId: randomUUID(),
    semesterId: randomUUID(),
    courseId: randomUUID(),
    studentIds: Array.from({ length: studentCount }, () => randomUUID()),
    studentNames: Array.from(
      { length: studentCount },
      (_, index) => `Mahasiswa DHK ${suffix} ${String(index + 1).padStart(2, "0")}`,
    ),
    studentNims: Array.from(
      { length: studentCount },
      (_, index) => `DHK${suffix}${String(index + 1).padStart(3, "0")}`,
    ),
    lecturerIds: [randomUUID(), randomUUID()],
    lecturerNames: [`Dosen PJMK ${suffix}`, `Dosen Pengampu ${suffix}`],
    suffix,
  };
}

export async function seedDhkFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: DhkFixture,
  withRoster = true,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      const startYear = await findUnusedSemesterYear(transaction);
      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (
          ${fixture.programId}, ${`DHK-${fixture.suffix}`},
          ${`Program DHK ${fixture.suffix}`}, 'S2', 30
        )
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
        VALUES (${fixture.semesterId}, ${startYear}, ${startYear + 1}, 'Ganjil')
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (
          ${fixture.courseId}, ${`MK-${fixture.suffix}`},
          ${`Mata Kuliah DHK ${fixture.suffix}`}, ${fixture.programId}
        )
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id,
          tahun_angkatan, nama_kelas
        ) VALUES (
          ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId},
          ${new Date().getFullYear()}, ${fixture.className}
        )
      `;

      for (const [index, lecturerId] of fixture.lecturerIds.entries()) {
        await transaction`
          INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
          VALUES (
            ${lecturerId}, ${`DHK${fixture.suffix}${index}`},
            ${fixture.lecturerNames[index]}, 'Kedokteran Gigi', true
          )
        `;
        await transaction`
          INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
          VALUES (
            ${fixture.classId}, ${lecturerId}, ${index === 0 ? "pjmk" : "pengampu"}
          )
        `;
      }

      if (withRoster) await seedRoster(transaction, fixture);
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

async function findUnusedSemesterYear(transaction: postgres.TransactionSql): Promise<number> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = 1900 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 8000);

    const [existing] = await transaction`
      SELECT id FROM academic.tahun_ajaran
      WHERE tahun_mulai = ${candidate} AND tahun_selesai = ${candidate + 1}
        AND semester = 'Ganjil'
      LIMIT 1
    `;

    if (!existing) return candidate;
  }

  throw new Error("Could not find an unused year for the DHK fixture.");
}

async function seedRoster(
  transaction: postgres.TransactionSql,
  fixture: DhkFixture,
): Promise<void> {
  for (const [index, studentId] of fixture.studentIds.entries()) {
    await transaction`
      INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
      VALUES (
        ${studentId}, ${fixture.studentNims[index]}, ${fixture.studentNames[index]},
        ${new Date().getFullYear()}, ${fixture.programId}
      )
    `;
    await transaction`
      INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
      VALUES (${fixture.classId}, ${studentId})
    `;
  }
}

export async function cleanupDhkFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: DhkFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
      await transaction`
        DELETE FROM academic.mahasiswa WHERE id = ANY(${fixture.studentIds}::uuid[])
      `;
      await transaction`
        DELETE FROM academic.dosen WHERE id = ANY(${fixture.lecturerIds}::uuid[])
      `;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}
