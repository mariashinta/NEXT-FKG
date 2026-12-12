import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import {
  cleanupClassInformationFixture,
  createClassInformationFixture,
} from "./fixtures/class-information";
import {
  cleanupArchiveSummaryWorkspaceFixture,
  createArchiveSummaryWorkspaceFixture,
  seedArchiveSummaryWorkspaceFixture,
} from "./fixtures/archive-summary-workspace";
import { readArchiveTestEnvironment } from "./fixtures/class-archive-storage-helpers";
import { seedClassListFixture } from "./fixtures/class-list-summary";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

const tabTargets = [
  { label: "Info", path: "" },
  { label: "Mahasiswa", path: "/mahasiswa" },
  { label: "Dosen", path: "/dosen" },
  { label: "Daftar Hadir Kuliah", path: "/dhk" },
  { label: "Daftar Hadir Ujian & Nilai", path: "/dhu" },
  { label: "Input Nilai", path: "/nilai" },
  { label: "Arsip Digital", path: "/arsip" },
];

async function capture(page: Page, name: string): Promise<void> {
  const directory = process.env.PLAYWRIGHT_CAPTURE_DIR;

  if (!directory) return;

  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: `${directory}/${name}.png`, fullPage: true });
}

async function expectNoPageOverflow(page: Page): Promise<void> {
  const width = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));

  expect(width.scroll).toBeLessThanOrEqual(width.client + 1);
}

async function activateSemester(
  databaseUrl: string,
  administratorId: string,
  semesterId: string,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`UPDATE academic.tahun_ajaran SET is_active = true WHERE id = ${semesterId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

test("AC-UI-001.08 aligns the class list and detail with the mockup across widths", async ({
  page,
}) => {
  test.setTimeout(240_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassInformationFixture(config.DATABASE_URL, session.user.id);

  try {
    const summary = await seedClassListFixture(config.DATABASE_URL, session.user.id, fixture);

    await activateSemester(config.DATABASE_URL, session.user.id, fixture.semesterId);

    for (const width of [1440, 900, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/kelas?semesterId=${fixture.semesterId}&programId=${fixture.programId}`, {
        waitUntil: "networkidle",
      });
      await capture(page, `kelas-${width}`);
      await expectNoPageOverflow(page);

      await page.goto(`/kelas/${summary.classId}`, { waitUntil: "networkidle" });
      await capture(page, `kelas-detail-${width}`);
      await expectNoPageOverflow(page);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/kelas", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Tambah kelas" }).click();
    await capture(page, "kelas-dialog-1440");
    await page
      .getByRole("dialog", { name: "Tambah kelas" })
      .getByRole("button", { name: "Batal" })
      .click();

    await page.setViewportSize({ width: 390, height: 900 });
    await page.getByRole("button", { name: "Tambah kelas" }).click();
    await capture(page, "kelas-dialog-390");
    await page
      .getByRole("dialog", { name: "Tambah kelas" })
      .getByRole("button", { name: "Batal" })
      .click();

    await page.goto(`/kelas/${summary.classId}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Ubah informasi" }).click();
    await expect(
      page.getByRole("dialog", { name: "Ubah informasi kelas" }).getByLabel("Mata Kuliah"),
    ).toHaveValue(summary.courseId);
    await capture(page, "kelas-detail-dialog-390");
    await page
      .getByRole("dialog", { name: "Ubah informasi kelas" })
      .getByRole("button", { name: "Batal" })
      .click();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Ubah informasi" }).click();
    await expect(
      page.getByRole("dialog", { name: "Ubah informasi kelas" }).getByLabel("Mata Kuliah"),
    ).toHaveValue(summary.courseId);
    await capture(page, "kelas-detail-dialog-1440");
    await page
      .getByRole("dialog", { name: "Ubah informasi kelas" })
      .getByRole("button", { name: "Batal" })
      .click();

    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/kelas", { waitUntil: "networkidle" });

    const row = page.getByRole("row").filter({ hasText: summary.className });

    await expect(row.getByRole("link", { name: "Rincian" })).toBeVisible();
    await page.goto(`/kelas?programId=${fixture.otherProgramId}`, { waitUntil: "networkidle" });
    await expect(page.getByText("Tidak ada kelas yang sesuai dengan penyaring.")).toBeVisible();
    await capture(page, "kelas-empty-390");

    await page.goto("/kelas?semesterId=not-a-uuid&semesterId=not-a-uuid", {
      waitUntil: "networkidle",
    });

    const filterError = page.getByRole("main").getByRole("alert");

    await expect(filterError).toBeVisible();
    await expect(filterError).toHaveText("Periksa kembali informasi kelas yang diisi.");
    await capture(page, "kelas-error-390");

    await page.goto(`/kelas/${summary.classId}`, { waitUntil: "networkidle" });

    const tabs = page.getByRole("navigation", { name: "Navigasi detail kelas" });

    expect(await tabs.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);

    for (const target of tabTargets) {
      const link = tabs.getByRole("link", { name: target.label });

      await link.focus();
      await expect(link).toBeFocused();
      await expect(link).toHaveAttribute("href", `/kelas/${summary.classId}${target.path}`);
    }

    await expect(tabs.getByRole("link", { name: "Info" })).toHaveAttribute("aria-current", "page");

    await tabs.getByRole("link", { name: "Arsip Digital" }).focus();
    await capture(page, "kelas-detail-focus-390");

    await page.getByRole("button", { name: "Ubah informasi" }).click();

    const editDialog = page.getByRole("dialog", { name: "Ubah informasi kelas" });

    await expect(editDialog.getByLabel("Mata Kuliah")).toHaveValue(summary.courseId);
    await editDialog.getByLabel("Tahun Angkatan").selectOption("2027");
    await editDialog.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(editDialog).toBeHidden({ timeout: 15_000 });
    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(
      summary.className.replace("2026", "2027"),
    );
  } finally {
    await cleanupClassInformationFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-UI-001.08 shows the class archive status from PostgreSQL", async ({ page }) => {
  test.setTimeout(120_000);

  const session = await signInAsQaAdmin(page);

  const environment = readArchiveTestEnvironment();
  const fixture = createArchiveSummaryWorkspaceFixture();

  try {
    await seedArchiveSummaryWorkspaceFixture(environment, session.user.id, fixture);
    await page.goto(`/kelas/${fixture.partialClassId}`, { waitUntil: "networkidle" });

    const status = page.getByRole("region", { name: "Status arsip" });

    await expect(status).toContainText(/DHK\s*Sudah Unggah/);
    await expect(status).toContainText(/DHUN\s*Menunggu/);
  } finally {
    await cleanupArchiveSummaryWorkspaceFixture(environment, fixture);
  }
});
