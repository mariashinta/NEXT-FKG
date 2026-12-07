import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type DhunWiringPerson = { id: string; nip: string; name: string };

export type DhunWiringStudent = { id: string; nim: string; name: string };

export type DhunWiringFixture = {
  classId: string;
  className: string;
  programId: string;
  semesterId: string;
  courseId: string;
  students: { first: DhunWiringStudent; second: DhunWiringStudent; third: DhunWiringStudent };
  lecturers: {
    initialPjmk: DhunWiringPerson;
    replacementPjmk: DhunWiringPerson;
    initialPengampu: DhunWiringPerson;
    pengampuOne: DhunWiringPerson;
    pengampuTwo: DhunWiringPerson;
    finalPengampu: DhunWiringPerson;
  };
  suffix: string;
};

export function createDhunWiringFixture(): DhunWiringFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const nimBase = String(100000 + (Number.parseInt(suffix.slice(0, 6), 16) % 899999));

  return {
    classId: randomUUID(),
    className: `S2 - DHNW-${suffix} - 2026`,
    programId: randomUUID(),
    semesterId: randomUUID(),
    courseId: randomUUID(),
    students: {
      first: { id: randomUUID(), nim: `0422${nimBase}1`, name: `Peserta Satu ${suffix}` },
      second: { id: randomUUID(), nim: `0422${nimBase}2`, name: `Peserta Dua ${suffix}` },
      third: { id: randomUUID(), nim: `0422${nimBase}3`, name: `Peserta Tiga ${suffix}` },
    },
    lecturers: {
      initialPjmk: { id: randomUUID(), nip: `1981${suffix}1`, name: `drg. PJMK Awal ${suffix}` },
      replacementPjmk: {
        id: randomUUID(),
        nip: `1982${suffix}2`,
        name: `drg. PJMK Baru ${suffix}`,
      },
      initialPengampu: {
        id: randomUUID(),
        nip: `1983${suffix}3`,
        name: `drg. Pengampu Lama ${suffix}`,
      },
      pengampuOne: {
        id: randomUUID(),
        nip: `1984${suffix}4`,
        name: `drg. Pengampu Satu ${suffix}`,
      },
      pengampuTwo: { id: randomUUID(), nip: `1985${suffix}5`, name: `drg. Pengampu Dua ${suffix}` },
      finalPengampu: {
        id: randomUUID(),
        nip: `1986${suffix}6`,
        name: `drg. Pengampu Tiga ${suffix}`,
      },
    },
    suffix,
  };
}

async function findUnusedSemesterYear(transaction: postgres.TransactionSql): Promise<number> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = 2100 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 7000);

    const [existing] = await transaction`
      SELECT id FROM academic.tahun_ajaran
      WHERE tahun_mulai = ${candidate} AND tahun_selesai = ${candidate + 1}
        AND semester = 'Ganjil'
      LIMIT 1
    `;

    if (!existing) return candidate;
  }

  throw new Error("Could not find an unused year for DHUN wiring fixture.");
}

async function withFixtureTransaction(
  databaseUrl: string,
  administratorId: string,
  run: (transaction: postgres.TransactionSql) => Promise<void>,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await run(transaction);
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function seedDhunWiringFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: DhunWiringFixture,
): Promise<void> {
  const { students, lecturers } = fixture;

  await withFixtureTransaction(databaseUrl, administratorId, async (transaction) => {
    const startYear = await findUnusedSemesterYear(transaction);

    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${fixture.programId}, ${`DHNW-${fixture.suffix}`}, ${`Prodi DHNW ${fixture.suffix}`}, 'S2', 30)
    `;
    await transaction`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
      VALUES (${fixture.semesterId}, ${startYear}, ${startYear + 1}, 'Ganjil', true)
    `;
    await transaction`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${fixture.courseId}, ${`MKDN-${fixture.suffix}`}, ${`Mata Kuliah DHNW ${fixture.suffix}`}, ${fixture.programId})
    `;
    await transaction`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id,
        tahun_angkatan, nama_kelas, roster_version
      ) VALUES (
        ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId},
        ${fixture.programId}, 2026, ${fixture.className}, 0
      )
    `;

    for (const student of Object.values(students)) {
      await transaction`
        INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
        VALUES (${student.id}, ${student.nim}, ${student.name}, 2026, ${fixture.programId})
      `;
    }

    for (const lecturer of Object.values(lecturers)) {
      await transaction`
        INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
        VALUES (${lecturer.id}, ${lecturer.nip}, ${lecturer.name}, 'Konservasi', true)
      `;
    }

    await transaction`
      INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
      VALUES
        (${fixture.classId}, ${lecturers.initialPjmk.id}, 'pjmk'),
        (${fixture.classId}, ${lecturers.initialPengampu.id}, 'pengampu')
    `;
  });
}

export async function updateDhunStateInDb(
  databaseUrl: string,
  administratorId: string,
  fixture: DhunWiringFixture,
): Promise<void> {
  const { students, lecturers } = fixture;

  await withFixtureTransaction(databaseUrl, administratorId, async (transaction) => {
    await transaction`
      UPDATE academic.kelas_mahasiswa
      SET is_active = false, updated_at = now()
      WHERE kelas_id = ${fixture.classId} AND mahasiswa_id = ${students.first.id}
    `;
    await transaction`
      INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id, is_active)
      VALUES (${fixture.classId}, ${students.third.id}, true)
      ON CONFLICT (kelas_id, mahasiswa_id) DO UPDATE SET is_active = true, updated_at = now()
    `;
    await transaction`
      UPDATE academic.kelas
      SET roster_version = roster_version + 1, updated_at = now()
      WHERE id = ${fixture.classId}
    `;
    await transaction`
      INSERT INTO academic.nilai (kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision)
      VALUES (${fixture.classId}, ${students.third.id}, 'angka', 87.5, 'A', ${administratorId}, 1)
      ON CONFLICT (kelas_id, mahasiswa_id) DO UPDATE
      SET metode_input = 'angka', nilai_angka = 87.5, nilai_huruf = 'A', revision = academic.nilai.revision + 1
    `;
    await transaction`
      DELETE FROM academic.kelas_dosen
      WHERE kelas_id = ${fixture.classId} AND peran = 'pengampu' AND dosen_id = ${lecturers.pengampuOne.id}
    `;
    await transaction`
      INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
      VALUES (${fixture.classId}, ${lecturers.finalPengampu.id}, 'pengampu')
      ON CONFLICT DO NOTHING
    `;
  });
}

export async function setDhunRosterActiveInDb(
  databaseUrl: string,
  administratorId: string,
  classId: string,
  studentId: string | null,
): Promise<void> {
  await withFixtureTransaction(databaseUrl, administratorId, async (transaction) => {
    if (studentId === null) {
      await transaction`
        UPDATE academic.kelas_mahasiswa
        SET is_active = false, updated_at = now()
        WHERE kelas_id = ${classId}
      `;
    } else {
      await transaction`
        INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id, is_active)
        VALUES (${classId}, ${studentId}, true)
        ON CONFLICT (kelas_id, mahasiswa_id) DO UPDATE SET is_active = true, updated_at = now()
      `;
    }

    await transaction`
      UPDATE academic.kelas
      SET roster_version = roster_version + 1, updated_at = now()
      WHERE id = ${classId}
    `;
  });
}

export async function cleanupDhunWiringFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: DhunWiringFixture,
): Promise<void> {
  const studentIds = Object.values(fixture.students).map((student) => student.id);
  const lecturerIds = Object.values(fixture.lecturers).map((lecturer) => lecturer.id);

  await withFixtureTransaction(databaseUrl, administratorId, async (transaction) => {
    await transaction`DELETE FROM academic.nilai WHERE kelas_id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
    await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
    await transaction`DELETE FROM academic.mahasiswa WHERE id = ANY(${studentIds}::uuid[])`;
    await transaction`DELETE FROM academic.dosen WHERE id = ANY(${lecturerIds}::uuid[])`;
    await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
  });
}
