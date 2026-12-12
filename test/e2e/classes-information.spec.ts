import { mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import {
  cleanupClassInformationFixture,
  createClassInformationFixture,
  CLASS_PAGE_SIZE,
  seedClassesAroundTarget,
  type ClassInformationFixture,
} from "./fixtures/class-information";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function captureState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S2-02-${name}.png`, fullPage: true });
}

async function activateSemester(page: Page, year: number, term: "Ganjil" | "Genap"): Promise<void> {
  const label = `${year}/${year + 1}`;
  const row = page.getByRole("row", { name: new RegExp(`${label}.*${term}`) });

  await page.getByRole("button", { name: `Aktifkan Semester ${term} ${label}` }).click();
  await expect(row.getByText("Aktif", { exact: true })).toBeVisible();
}

async function createCourse(
  page: Page,
  fixture: ClassInformationFixture,
  administratorId: string,
): Promise<{ code: string; id: string; name: string }> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const courseCode = `FE-${suffix}`;
  const courseName = `Riset Kedokteran Digital ${suffix}`;

  await page.goto("/master-data/mata-kuliah", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Tambah mata kuliah" }).click();
  await page.getByLabel("Kode mata kuliah").fill(courseCode);
  await page.locator("#course-name").fill(courseName);
  await page.locator("#course-program").selectOption(fixture.programId);
  await page.getByRole("button", { name: "Simpan mata kuliah" }).click();

  const row = page.getByRole("row", {
    name: new RegExp(`${courseCode}.*${courseName}.*${fixture.programCode}`),
  });

  await expect(row).toBeVisible();

  const database = postgres(qaAdminEnvironment().DATABASE_URL, { max: 1 });

  try {
    const [record] = await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      return transaction`SELECT id FROM academic.mata_kuliah WHERE kode = ${courseCode}`;
    });

    return { code: courseCode, id: String(record?.id ?? ""), name: courseName };
  } finally {
    await database.end({ timeout: 5 });
  }
}

test("AC-KL-001.01 AC-KL-001.02 AC-KL-001.03 AC-KL-001.04 AC-MD-002.02 AC-MD-003.01 wires class information to PostgreSQL", async ({
  page,
}) => {
  test.setTimeout(150_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassInformationFixture(config.DATABASE_URL, session.user.id);

  try {
    await page.goto("/kelas", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Tambah kelas" }).click();
    const createDialog = page.getByRole("dialog", { name: "Tambah kelas" });
    await expect(
      createDialog.getByText("Belum ada semester aktif. Aktifkan semester terlebih dahulu."),
    ).toBeVisible();
    await captureState(page, "no-active-semester");
    await createDialog.getByRole("button", { name: "Batal" }).click();

    await page.goto("/master-data/tahun-ajaran", { waitUntil: "networkidle" });
    await activateSemester(page, fixture.semesterStartYear, "Ganjil");
    await activateSemester(page, fixture.semesterStartYear, "Genap");
    await page.reload({ waitUntil: "networkidle" });

    const course = await createCourse(page, fixture, session.user.id);
    expect(course.id).toMatch(/[\da-f-]{36}/);

    const paginationSeed = await seedClassesAroundTarget(
      config.DATABASE_URL,
      session.user.id,
      fixture,
      course.id,
    );

    expect(paginationSeed.classesBeforeTarget).toBeGreaterThanOrEqual(CLASS_PAGE_SIZE * 2);
    expect(paginationSeed.classesAfterTarget).toBeGreaterThanOrEqual(CLASS_PAGE_SIZE);

    await page.goto("/kelas", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Tambah kelas" }).click();
    const form = page.getByRole("dialog", { name: "Tambah kelas" });
    const semester = form.getByLabel("Semester");
    await expect(semester.locator("option")).toHaveCount(3);
    await expect(
      semester.getByRole("option", {
        name: `Ganjil ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1}`,
      }),
    ).toHaveCount(1);
    await expect(
      semester.getByRole("option", {
        name: `Genap ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1}`,
      }),
    ).toHaveCount(1);

    await form.getByLabel("Program Studi").selectOption(fixture.programId);
    const courseSelect = form.getByLabel("Mata Kuliah");
    await expect(courseSelect.locator("option", { hasText: course.code })).toHaveCount(1);
    await expect(courseSelect.locator("option", { hasText: fixture.otherCourseCode })).toHaveCount(
      0,
    );
    await courseSelect.selectOption(course.id);
    await form.getByLabel("Tahun Angkatan").selectOption("2026");
    await semester.selectOption({
      label: `Ganjil ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1}`,
    });
    const className = `S2 - ${fixture.programCode.slice(3)} - 2026`;
    await expect(form.getByLabel("Nama Kelas")).toHaveValue(className);
    await captureState(page, "active-semester-course-options");
    await form.getByRole("button", { name: "Simpan kelas" }).click();
    await expect(createDialog).toBeHidden({ timeout: 15_000 });

    const targetPage = Math.floor(paginationSeed.classesBeforeTarget / CLASS_PAGE_SIZE) + 1;
    const targetListPath = `/kelas?page=${targetPage}`;

    await page.goto("/kelas?page=1", { waitUntil: "networkidle" });
    const pagination = page.getByRole("navigation", { name: "Paginasi kelas" });
    const pageIndicator = pagination.locator("p");
    await expect(pageIndicator).toHaveText(/^Halaman 1 dari \d+$/);

    for (let nextPage = 2; nextPage <= targetPage; nextPage += 1) {
      await pagination.getByRole("link", { name: "Halaman berikutnya" }).click();
      await expect(page).toHaveURL(new RegExp(`/kelas\\?page=${nextPage}$`));
    }

    await expect(pageIndicator).toHaveText(new RegExp(`^Halaman ${targetPage} dari \\d+$`));
    const pageCountMatch = (await pageIndicator.textContent())?.match(/Halaman \d+ dari (\d+)/);
    const pageCount = Number(pageCountMatch?.[1]);

    expect(pageCount).toBeGreaterThanOrEqual(3);
    expect(targetPage).toBeLessThanOrEqual(pageCount);

    const row = page.getByRole("row").filter({ hasText: className });
    const detailsLink = row.getByRole("link", { name: "Rincian" });
    await expect(detailsLink).toBeVisible();
    const classPath = await detailsLink.getAttribute("href");

    await detailsLink.click();
    await expect(page.getByRole("heading", { name: "Rincian Kelas" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(className);
    const identity = page.getByRole("region", { name: "Identitas kelas" });
    await expect(identity).toContainText("2026");
    await expect(identity).toContainText(fixture.programName);
    await expect(identity).toContainText(course.name);
    await captureState(page, "created-class-detail");

    await page.goto(targetListPath, { waitUntil: "networkidle" });
    const createdRow = page.getByRole("row").filter({ hasText: className });
    await createdRow.getByRole("button", { name: "Ubah" }).click();
    const editDialog = page.getByRole("dialog", { name: "Ubah informasi kelas" });
    await editDialog.getByLabel("Tahun Angkatan").selectOption("2027");
    await expect(editDialog.getByLabel("Nama Kelas")).toHaveValue(
      className.replace("2026", "2027"),
    );
    await editDialog.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(editDialog).toBeHidden({ timeout: 15_000 });

    const updatedName = className.replace("2026", "2027");
    const updatedRow = page.getByRole("row").filter({ hasText: updatedName });
    const updatedDetailsLink = updatedRow.getByRole("link", { name: "Rincian" });
    await expect(updatedDetailsLink).toBeVisible();
    await expect(updatedDetailsLink).toHaveAttribute("href", classPath ?? "");
    await updatedDetailsLink.click();
    await expect(page.getByRole("heading", { name: "Rincian Kelas" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(updatedName);
    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText("2027");
    await captureState(page, "updated-class-detail");

    await page.goto("/kelas?page=99", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(`/kelas?page=${pageCount}`);
    await expect(page.getByRole("navigation", { name: "Paginasi kelas" })).toContainText(
      `Halaman ${pageCount} dari ${pageCount}`,
    );
    await expect(page.getByRole("row").nth(1)).toBeVisible();
  } finally {
    await cleanupClassInformationFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});
