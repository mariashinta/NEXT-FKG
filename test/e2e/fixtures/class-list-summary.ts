import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import type { Page } from "@playwright/test";
import postgres from "postgres";
import { CLASS_PAGE_SIZE, type ClassInformationFixture } from "./class-information";

export type ClassListFixture = {
  classId: string;
  className: string;
  courseId: string;
  courseCode: string;
  courseName: string;
};

export type ClassListMutationFixture = {
  student: { id: string; nim: string; name: string };
  pjmk: { id: string; nip: string; name: string; department: string };
  replacementPjmk: { id: string; nip: string; name: string; department: string };
};

export async function captureClassListState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S2-08-${name}.png`, fullPage: true });
}

export async function seedClassListFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: ClassInformationFixture,
): Promise<ClassListFixture> {
  const database = postgres(databaseUrl, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const classId = randomUUID();
  const courseId = randomUUID();
  const courseCode = `CL-${suffix}`;
  const courseName = `Ringkasan Kelas ${suffix}`;
  const className = `S2 - ${fixture.programCode.slice(3)} - 2026`;

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (${courseId}, ${courseCode}, ${courseName}, ${fixture.programId})
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id,
          tahun_angkatan, nama_kelas
        ) VALUES (
          ${classId}, ${courseId}, ${fixture.semesterId}, ${fixture.programId}, 2026, ${className}
        )
      `;
    });

    return { classId, className, courseId, courseCode, courseName };
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function seedClassListMutationFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: ClassInformationFixture,
): Promise<ClassListMutationFixture> {
  const database = postgres(databaseUrl, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  const mutationFixture: ClassListMutationFixture = {
    student: { id: randomUUID(), nim: `E2EKL${suffix}`, name: `Mahasiswa Ringkasan ${suffix}` },
    pjmk: {
      id: randomUUID(),
      nip: `E2EKLP${suffix}`,
      name: `Dosen PJMK Ringkasan ${suffix}`,
      department: `Konservasi ${suffix}`,
    },
    replacementPjmk: {
      id: randomUUID(),
      nip: `E2EKLR${suffix}`,
      name: `Dosen Pengganti Ringkasan ${suffix}`,
      department: `Ortodonsia ${suffix}`,
    },
  };

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
        VALUES (
          ${mutationFixture.student.id}, ${mutationFixture.student.nim},
          ${mutationFixture.student.name}, 2026, ${fixture.programId}
        )
      `;

      for (const lecturer of [mutationFixture.pjmk, mutationFixture.replacementPjmk]) {
        await transaction`
          INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
          VALUES (
            ${lecturer.id}, ${lecturer.nip}, ${lecturer.name}, ${lecturer.department}, true
          )
        `;
      }
    });

    return mutationFixture;
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function seedClassListPagination(
  databaseUrl: string,
  administratorId: string,
  fixture: ClassInformationFixture,
  summary: ClassListFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      await transaction`
        INSERT INTO academic.kelas (
          mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        )
        SELECT id, ${fixture.semesterId}::uuid, ${fixture.otherProgramId}::uuid, 2026,
          'X - ' || ${fixture.programCode}::text || ' - other program'
        FROM academic.mata_kuliah WHERE kode = ${fixture.otherCourseCode}
        UNION ALL
        SELECT ${summary.courseId}::uuid, id, ${fixture.programId}::uuid, 2026,
          'Y - ' || ${fixture.programCode}::text || ' - other semester'
        FROM academic.tahun_ajaran
        WHERE tahun_mulai = ${fixture.semesterStartYear} AND semester = 'Genap'
      `;

      for (let index = 0; index < CLASS_PAGE_SIZE; index += 1) {
        const name = `A - ${fixture.programCode} - ${String(index + 1).padStart(2, "0")}`;

        await transaction`
          INSERT INTO academic.kelas (
            mata_kuliah_id, tahun_ajaran_id, program_studi_id,
            tahun_angkatan, nama_kelas
          ) VALUES (
            ${summary.courseId}, ${fixture.semesterId}, ${fixture.programId}, 2026, ${name}
          )
        `;
      }

      for (let index = 0; index < CLASS_PAGE_SIZE - 1; index += 1) {
        const name = `Z - ${fixture.programCode} - ${String(index + 1).padStart(2, "0")}`;

        await transaction`
          INSERT INTO academic.kelas (
            mata_kuliah_id, tahun_ajaran_id, program_studi_id,
            tahun_angkatan, nama_kelas
          ) VALUES (
            ${summary.courseId}, ${fixture.semesterId}, ${fixture.programId}, 2026, ${name}
          )
        `;
      }
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupClassListMutationFixture(
  databaseUrl: string,
  administratorId: string,
  classId: string,
  fixture: ClassListMutationFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${classId}`;
      await transaction`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${classId}`;
      await transaction`DELETE FROM academic.mahasiswa WHERE id = ${fixture.student.id}`;
      await transaction`
        DELETE FROM academic.dosen
        WHERE id IN (${fixture.pjmk.id}, ${fixture.replacementPjmk.id})
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}
