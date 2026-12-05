import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import {
  cleanupClassInformationFixture,
  createClassInformationFixture,
} from "./fixtures/class-information";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

type ClassListFixture = {
  className: string;
  courseCode: string;
  courseName: string;
};

async function seedClassListFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: Awaited<ReturnType<typeof createClassInformationFixture>>,
): Promise<ClassListFixture> {
  const database = postgres(databaseUrl, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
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
          mata_kuliah_id, tahun_ajaran_id, program_studi_id,
          tahun_angkatan, nama_kelas
        ) VALUES (
          ${courseId}, ${fixture.semesterId}, ${fixture.programId}, 2026, ${className}
        )
      `;
    });

    return { className, courseCode, courseName };
  } finally {
    await database.end({ timeout: 5 });
  }
}

test("AC-KL-004.01 AC-KL-004.02 AC-KL-004.03 AC-KL-004.04 filters and displays class summaries", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassInformationFixture(config.DATABASE_URL, session.user.id);

  try {
    const summary = await seedClassListFixture(config.DATABASE_URL, session.user.id, fixture);

    await page.goto("/kelas", { waitUntil: "networkidle" });
    const semesterFilter = page.getByLabel("Filter semester");
    const programFilter = page.getByLabel("Filter Program Studi");

    await expect(
      semesterFilter.getByRole("option", {
        name: `Ganjil ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1} (nonaktif)`,
      }),
    ).toBeAttached();
    await semesterFilter.selectOption(fixture.semesterId);
    await programFilter.selectOption(fixture.programId);
    await page.getByRole("button", { name: "Terapkan filter" }).click();

    await expect(page).toHaveURL(new RegExp(`semesterId=${fixture.semesterId}`));
    await expect(page).toHaveURL(new RegExp(`programId=${fixture.programId}`));
    await expect(semesterFilter).toHaveValue(fixture.semesterId);
    await expect(programFilter).toHaveValue(fixture.programId);

    const row = page.getByRole("row").filter({ hasText: summary.className });

    await expect(row).toBeVisible();
    await expect(row).toContainText(summary.courseCode);
    await expect(row).toContainText(summary.courseName);
    await expect(row).toContainText(fixture.programCode);
    await expect(row).toContainText(fixture.programName);
    await expect(row).toContainText("Belum ditetapkan");
    await expect(row).toContainText("0");

    await semesterFilter.selectOption({
      label: `Genap ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1} (nonaktif)`,
    });
    await page.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(row).toHaveCount(0);
    await expect(page.getByText("Tidak ada kelas yang sesuai dengan penyaring.")).toBeVisible();

    await semesterFilter.selectOption(fixture.semesterId);
    await page.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(row).toBeVisible();

    await programFilter.selectOption(fixture.otherProgramId);
    await page.getByRole("button", { name: "Terapkan filter" }).click();

    await expect(page).toHaveURL(new RegExp(`programId=${fixture.otherProgramId}`));
    await expect(page.getByText("Tidak ada kelas yang sesuai dengan penyaring.")).toBeVisible();
    await expect(page.getByRole("region", { name: "Daftar kelas" }).getByRole("alert")).toHaveCount(
      0,
    );

    await page.goto(`/kelas?semesterId=${fixture.semesterId}&semesterId=${fixture.semesterId}`, {
      waitUntil: "networkidle",
    });
    await expect(page.getByRole("region", { name: "Daftar kelas" }).getByRole("alert")).toHaveText(
      "Periksa kembali informasi kelas yang diisi.",
    );
  } finally {
    await cleanupClassInformationFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});
