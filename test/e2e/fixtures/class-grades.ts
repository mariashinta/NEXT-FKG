import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import type { Page } from "@playwright/test";
import postgres from "postgres";

export type GradeFixtureStudent = {
  id: string;
  nim: string;
  name: string;
};

export type ClassGradesFixture = {
  classId: string;
  emptyClassId: string;
  className: string;
  emptyClassName: string;
  programId: string;
  programCode: string;
  programName: string;
  semesterId: string;
  semesterStartYear: number;
  courseId: string;
  courseCode: string;
  courseName: string;
  students: {
    alpha: GradeFixtureStudent;
    beta: GradeFixtureStudent;
    gamma: GradeFixtureStudent;
    delta: GradeFixtureStudent;
    other: GradeFixtureStudent;
  };
};

export async function captureGradeState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S3-02-${name}.png`, fullPage: true });
}

function buildFixture(): ClassGradesFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  function student(code: string, label: string): GradeFixtureStudent {
    return {
      id: randomUUID(),
      nim: `FE32${suffix}${code}`,
      name: `Mahasiswa ${label} ${suffix.slice(-4)}`,
    };
  }

  return {
    classId: randomUUID(),
    emptyClassId: randomUUID(),
    className: `S2 - GRD${suffix.slice(0, 4)} - 2026`,
    emptyClassName: `S2 - GRD${suffix.slice(0, 4)} - 2025`,
    programId: randomUUID(),
    programCode: `GRD-${suffix.slice(0, 6)}`,
    programName: `Program Nilai ${suffix}`,
    semesterId: randomUUID(),
    semesterStartYear: 0,
    courseId: randomUUID(),
    courseCode: `MK-GRD-${suffix.slice(0, 5)}`,
    courseName: `Evaluasi Klinik ${suffix}`,
    students: {
      alpha: student("01", "Alpha"),
      beta: student("02", "Beta"),
      gamma: student("03", "Gamma"),
      delta: student("04", "Delta"),
      other: student("99", "Luar Kelas"),
    },
  };
}

async function allocateSemesterYear(transaction: postgres.TransactionSql): Promise<number> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = 2100 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 7000);

    const [existing] = await transaction`
      SELECT id FROM academic.tahun_ajaran
      WHERE tahun_mulai = ${candidate} AND tahun_selesai = ${candidate + 1} AND semester = 'Ganjil'
      LIMIT 1
    `;

    if (!existing) return candidate;
  }

  throw new Error("Could not allocate a unique semester year for grade fixture.");
}

export async function createClassGradesFixture(
  databaseUrl: string,
  administratorId: string,
): Promise<ClassGradesFixture> {
  const database = postgres(databaseUrl, { max: 1 });
  const fixture = buildFixture();

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      fixture.semesterStartYear = await allocateSemesterYear(transaction);

      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${fixture.programId}, ${fixture.programCode}, ${fixture.programName}, 'S2', 30)
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
        VALUES (
          ${fixture.semesterId}, ${fixture.semesterStartYear},
          ${fixture.semesterStartYear + 1}, 'Ganjil', true
        )
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (
          ${fixture.courseId}, ${fixture.courseCode}, ${fixture.courseName}, ${fixture.programId}
        )
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id,
          tahun_angkatan, nama_kelas, roster_version
        ) VALUES
          (
            ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId},
            ${fixture.programId}, 2026, ${fixture.className}, 1
          ),
          (
            ${fixture.emptyClassId}, ${fixture.courseId}, ${fixture.semesterId},
            ${fixture.programId}, 2025, ${fixture.emptyClassName}, 0
          )
      `;

      for (const student of Object.values(fixture.students)) {
        await transaction`
          INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
          VALUES (${student.id}, ${student.nim}, ${student.name}, 2026, ${fixture.programId})
        `;
      }

      for (const student of [
        fixture.students.alpha,
        fixture.students.beta,
        fixture.students.gamma,
      ]) {
        await transaction`
          INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
          VALUES (${fixture.classId}, ${student.id})
        `;
      }
    });

    return fixture;
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function enrollConflictStudent(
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
        INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
        VALUES (${classId}, ${studentId})
      `;
      await transaction`
        UPDATE academic.kelas
        SET roster_version = roster_version + 1
        WHERE id = ${classId}
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupClassGradesFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: ClassGradesFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });
  const studentIds = Object.values(fixture.students).map(({ id }) => id);
  const classIds = [fixture.classId, fixture.emptyClassId];

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.nilai WHERE kelas_id = ANY(${classIds}::uuid[])`;
      await transaction`
        DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ANY(${classIds}::uuid[])
      `;
      await transaction`DELETE FROM academic.kelas WHERE id = ANY(${classIds}::uuid[])`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
      await transaction`DELETE FROM academic.mahasiswa WHERE id = ANY(${studentIds}::uuid[])`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}
