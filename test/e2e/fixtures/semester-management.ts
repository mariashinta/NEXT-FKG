import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import postgres from "postgres";

export type ClassReference = { classId: string; courseId: string; programId: string };

export async function createSemester(
  page: Page,
  startYear: number,
  term: "Ganjil" | "Genap",
  active: boolean,
): Promise<void> {
  await page.getByRole("button", { name: "Tambah semester" }).click();
  await page.getByLabel("Tahun mulai").fill(String(startYear));
  await page.getByLabel("Tipe semester").selectOption(term);
  await page.getByLabel("Status awal").selectOption(String(active));
  await page.getByRole("button", { name: "Simpan semester" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    `Semester ${term} ${startYear}/${startYear + 1} berhasil disimpan.`,
  );
}

export async function findUnusedStartYear(databaseUrl: string, userId: string): Promise<number> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    return await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      for (let attempt = 0; attempt < 20; attempt += 1) {
        const startYear = 1900 + (Number.parseInt(randomUUID().slice(0, 4), 16) % 8000);

        const [existing] = await transaction`
          SELECT id FROM academic.tahun_ajaran WHERE tahun_mulai = ${startYear} LIMIT 1
        `;

        if (!existing) return startYear;
      }

      throw new Error("Could not find an unused semester year for the E2E fixture.");
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function createClassReference(
  databaseUrl: string,
  userId: string,
  startYear: number,
): Promise<ClassReference> {
  const client = postgres(databaseUrl, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const fixture = { classId: randomUUID(), courseId: randomUUID(), programId: randomUUID() };

  try {
    await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      const [semester] = await transaction`
        SELECT id FROM academic.tahun_ajaran
        WHERE tahun_mulai = ${startYear} AND semester = 'Genap'
      `;

      if (!semester) throw new Error("The semester UI did not persist the selected semester.");

      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${fixture.programId}, ${`FE${suffix}`}, 'Prodi Fixture', 'S2', 30)
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (${fixture.courseId}, ${`MK${suffix}`}, 'Mata Kuliah Fixture', ${fixture.programId})
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES (
          ${fixture.classId}, ${fixture.courseId}, ${semester.id}, ${fixture.programId},
          ${startYear}, ${`Kelas Fixture ${suffix}`}
        )
      `;
    });

    return fixture;
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function expectClassRetained(
  databaseUrl: string,
  userId: string,
  classId: string,
): Promise<void> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    const [record] = await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      return transaction`SELECT id FROM academic.kelas WHERE id = ${classId}`;
    });

    expect(record?.id).toBe(classId);
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function cleanupSemesterManagementFixture(
  databaseUrl: string,
  userId: string,
  startYear: number,
  fixture?: ClassReference,
): Promise<void> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      if (fixture) {
        await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
        await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
        await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
      }

      await transaction`
        DELETE FROM academic.tahun_ajaran
        WHERE tahun_mulai = ${startYear} AND semester IN ('Ganjil', 'Genap')
      `;
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}
