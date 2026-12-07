import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type DhkWiringFixture = {
  classId: string;
  className: string;
  programId: string;
  semesterId: string;
  courseId: string;
  students: {
    first: { id: string; nim: string; name: string };
    second: { id: string; nim: string; name: string };
  };
  lecturers: {
    initialPjmk: { id: string; nip: string; name: string };
    replacementPjmk: { id: string; nip: string; name: string };
    finalPjmk: { id: string; nip: string; name: string };
    pengampu: { id: string; nip: string; name: string };
  };
  suffix: string;
};

export function createDhkWiringFixture(): DhkWiringFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const nimBase = String(100000 + (Number.parseInt(suffix.slice(0, 6), 16) % 899999));

  return {
    classId: randomUUID(),
    className: `S2 - DHKW-${suffix} - 2026`,
    programId: randomUUID(),
    semesterId: randomUUID(),
    courseId: randomUUID(),
    students: {
      first: { id: randomUUID(), nim: `0421${nimBase}1`, name: `Mahasiswa Satu ${suffix}` },
      second: { id: randomUUID(), nim: `0421${nimBase}2`, name: `Mahasiswa Dua ${suffix}` },
    },
    lecturers: {
      initialPjmk: { id: randomUUID(), nip: `1981${suffix}1`, name: `drg. Awal ${suffix}` },
      replacementPjmk: {
        id: randomUUID(),
        nip: `1982${suffix}2`,
        name: `drg. Pengganti ${suffix}`,
      },
      finalPjmk: { id: randomUUID(), nip: `1983${suffix}3`, name: `drg. Terbaru ${suffix}` },
      pengampu: { id: randomUUID(), nip: `1984${suffix}4`, name: `drg. Pengampu ${suffix}` },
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

  throw new Error("Could not find an unused year for DHK wiring fixture.");
}

export async function seedDhkWiringFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: DhkWiringFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });
  const { students, lecturers } = fixture;

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      const startYear = await findUnusedSemesterYear(transaction);
      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${fixture.programId}, ${`DHKW-${fixture.suffix}`}, ${`Prodi DHKW ${fixture.suffix}`}, 'S2', 30)
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
        VALUES (${fixture.semesterId}, ${startYear}, ${startYear + 1}, 'Ganjil')
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (${fixture.courseId}, ${`MKW-${fixture.suffix}`}, ${`Mata Kuliah DHKW ${fixture.suffix}`}, ${fixture.programId})
      `;
      await transaction`
        INSERT INTO academic.kelas (id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas)
        VALUES (${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId}, 2026, ${fixture.className})
      `;

      for (const student of [students.first, students.second]) {
        await transaction`
          INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
          VALUES (${student.id}, ${student.nim}, ${student.name}, 2026, ${fixture.programId})
        `;
      }

      for (const lecturer of [
        lecturers.initialPjmk,
        lecturers.replacementPjmk,
        lecturers.finalPjmk,
        lecturers.pengampu,
      ]) {
        await transaction`
          INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
          VALUES (${lecturer.id}, ${lecturer.nip}, ${lecturer.name}, 'Konservasi', true)
        `;
      }

      await transaction`
        INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
        VALUES
          (${fixture.classId}, ${lecturers.initialPjmk.id}, 'pjmk'),
          (${fixture.classId}, ${lecturers.pengampu.id}, 'pengampu')
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function enrollDhkStudentInDb(
  databaseUrl: string,
  administratorId: string,
  classId: string,
  studentId: string,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id, is_active)
        VALUES (${classId}, ${studentId}, true)
        ON CONFLICT (kelas_id, mahasiswa_id) DO UPDATE SET is_active = true
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function updateDhkRosterAndPjmkInDb(
  databaseUrl: string,
  administratorId: string,
  classId: string,
  studentId: string,
  pjmkLecturerId: string,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id, is_active)
        VALUES (${classId}, ${studentId}, true)
        ON CONFLICT (kelas_id, mahasiswa_id) DO UPDATE SET is_active = true
      `;
      await transaction`
        DELETE FROM academic.kelas_dosen WHERE kelas_id = ${classId} AND peran = 'pjmk'
      `;
      await transaction`
        INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
        VALUES (${classId}, ${pjmkLecturerId}, 'pjmk')
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function clearDhkRosterInDb(
  databaseUrl: string,
  administratorId: string,
  classId: string,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${classId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupDhkWiringFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: DhkWiringFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });
  const studentIds = [fixture.students.first.id, fixture.students.second.id];

  const lecturerIds = [
    fixture.lecturers.initialPjmk.id,
    fixture.lecturers.replacementPjmk.id,
    fixture.lecturers.finalPjmk.id,
    fixture.lecturers.pengampu.id,
  ];

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
      await transaction`DELETE FROM academic.mahasiswa WHERE id = ANY(${studentIds}::uuid[])`;
      await transaction`DELETE FROM academic.dosen WHERE id = ANY(${lecturerIds}::uuid[])`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}
