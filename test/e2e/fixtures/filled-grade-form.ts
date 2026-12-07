import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import type { Page } from "@playwright/test";
import postgres from "postgres";

export type FilledGradeFormFixture = {
  classId: string;
  emptyClassId: string;
  className: string;
  emptyClassName: string;
  programId: string;
  programName: string;
  semesterId: string;
  semesterStartYear: number;
  courseId: string;
  courseCode: string;
  courseName: string;
  studentIds: string[];
  studentNames: string[];
  studentNims: string[];
  lecturerIds: [string, string];
  lecturerNames: [string, string];
  lecturerNips: [string, string];
  suffix: string;
};

export async function captureFilledGradeFormState(
  page: Page,
  name: string,
  fullPage = true,
): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S3-07-${name}.png`, fullPage });
}

export function createFilledGradeFormFixture(studentCount = 3): FilledGradeFormFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  return {
    classId: randomUUID(),
    emptyClassId: randomUUID(),
    className: `S2 - FNF${suffix.slice(0, 4)} - 2026`,
    emptyClassName: `S2 - FNF${suffix.slice(0, 4)} - 2025`,
    programId: randomUUID(),
    programName: `Program Formulir Nilai ${suffix}`,
    semesterId: randomUUID(),
    semesterStartYear: 0,
    courseId: randomUUID(),
    courseCode: `MKF-${suffix.slice(0, 5)}`,
    courseName: `Mata Kuliah Nilai ${suffix}`,
    studentIds: Array.from({ length: studentCount }, () => randomUUID()),
    studentNames: Array.from(
      { length: studentCount },
      (_, index) => `Mahasiswa Nilai ${suffix} ${String(index + 1).padStart(2, "0")}`,
    ),
    studentNims: Array.from(
      { length: studentCount },
      (_, index) => `FNF${suffix}${String(index + 1).padStart(3, "0")}`,
    ),
    lecturerIds: [randomUUID(), randomUUID()],
    lecturerNames: [`drg. PJMK ${suffix}`, `drg. Pengampu ${suffix}`],
    lecturerNips: [`1980${suffix.slice(0, 6)}1`, `1981${suffix.slice(0, 6)}2`],
    suffix,
  };
}

async function allocateSemesterYear(transaction: postgres.TransactionSql): Promise<number> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = 2000 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 7500);

    const [existing] = await transaction`
      SELECT id FROM academic.tahun_ajaran
      WHERE tahun_mulai = ${candidate} AND tahun_selesai = ${candidate + 1}
        AND semester = 'Ganjil'
      LIMIT 1
    `;

    if (!existing) return candidate;
  }

  throw new Error("Could not allocate an unused semester year for filled grade form fixture.");
}

async function insertClassAndLecturers(
  transaction: postgres.TransactionSql,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  await transaction`
    INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
    VALUES (
      ${fixture.programId}, ${`FNF-${fixture.suffix.slice(0, 6)}`},
      ${fixture.programName}, 'S2', 30
    )
  `;
  await transaction`
    INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
    VALUES (${fixture.semesterId}, ${fixture.semesterStartYear}, ${fixture.semesterStartYear + 1}, 'Ganjil')
  `;
  await transaction`
    INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
    VALUES (${fixture.courseId}, ${fixture.courseCode}, ${fixture.courseName}, ${fixture.programId})
  `;
  await transaction`
    INSERT INTO academic.kelas (
      id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
    ) VALUES
      (
        ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId},
        2026, ${fixture.className}
      ),
      (
        ${fixture.emptyClassId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId},
        2025, ${fixture.emptyClassName}
      )
  `;

  for (const [index, lecturerId] of fixture.lecturerIds.entries()) {
    await transaction`
      INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
      VALUES (${lecturerId}, ${fixture.lecturerNips[index]}, ${fixture.lecturerNames[index]}, 'Konservasi', true)
    `;
    await transaction`
      INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
      VALUES (${fixture.classId}, ${lecturerId}, ${index === 0 ? "pjmk" : "pengampu"})
    `;
  }
}

export async function seedFilledGradeFormFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: FilledGradeFormFixture,
  withSavedGrades = false,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      fixture.semesterStartYear = await allocateSemesterYear(transaction);
      await insertClassAndLecturers(transaction, fixture);

      for (const [index, studentId] of fixture.studentIds.entries()) {
        await transaction`
          INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
          VALUES (${studentId}, ${fixture.studentNims[index]}, ${fixture.studentNames[index]}, 2026, ${fixture.programId})
        `;
        await transaction`
          INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
          VALUES (${fixture.classId}, ${studentId})
        `;
      }

      if (withSavedGrades && fixture.studentIds[0]) {
        await transaction`
          INSERT INTO academic.nilai (kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision)
          VALUES (${fixture.classId}, ${fixture.studentIds[0]}, 'angka', 0, 'E', ${administratorId}, 1)
        `;
      }

      if (withSavedGrades && fixture.studentIds[1]) {
        await transaction`
          INSERT INTO academic.nilai (kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision)
          VALUES (${fixture.classId}, ${fixture.studentIds[1]}, 'huruf', null, 'B+', ${administratorId}, 1)
        `;
      }
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupFilledGradeFormFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });
  const classIds = [fixture.classId, fixture.emptyClassId];

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.nilai WHERE kelas_id = ANY(${classIds}::uuid[])`;
      await transaction`DELETE FROM academic.kelas_dosen WHERE kelas_id = ANY(${classIds}::uuid[])`;
      await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ANY(${classIds}::uuid[])`;
      await transaction`DELETE FROM academic.kelas WHERE id = ANY(${classIds}::uuid[])`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
      await transaction`DELETE FROM academic.mahasiswa WHERE id = ANY(${fixture.studentIds}::uuid[])`;
      await transaction`DELETE FROM academic.dosen WHERE id = ANY(${fixture.lecturerIds}::uuid[])`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}
