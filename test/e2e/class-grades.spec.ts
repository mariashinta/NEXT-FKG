import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  captureGradeState,
  cleanupClassGradesFixture,
  createClassGradesFixture,
  enrollConflictStudent,
  type ClassGradesFixture,
  type GradeFixtureStudent,
} from "./fixtures/class-grades";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

function studentRow(page: Page, student: GradeFixtureStudent): Locator {
  return page
    .getByRole("region", { name: "Daftar Nilai Mahasiswa" })
    .getByRole("row", { name: new RegExp(`${student.nim}.*${student.name}`) });
}

async function verifyThresholdConversions(page: Page, student: GradeFixtureStudent): Promise<void> {
  const input = page.getByLabel(`Nilai angka untuk ${student.name}`);
  const letter = page.getByLabel(`Huruf untuk ${student.name}`);

  for (const [score, expected] of [
    ["85", "A"],
    ["75", "B+"],
    ["65", "B"],
    ["55", "C+"],
    ["45", "C"],
    ["35", "D"],
    ["100", "A"],
    ["0", "E"],
  ] as const) {
    await input.fill(score);
    await expect(letter).toHaveText(expected);
  }
}

async function verifyEmptyClassState(page: Page, fixture: ClassGradesFixture): Promise<void> {
  await page.goto(`/kelas/${fixture.emptyClassId}/nilai`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Input Nilai" })).toBeVisible();

  const contextRegion = page.getByRole("region", { name: "Identitas kelas" });

  await expect(contextRegion).toContainText(fixture.emptyClassName);
  await expect(contextRegion).toContainText(fixture.courseName);
  await expect(contextRegion).toContainText(
    `Ganjil ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1}`,
  );
  await expect(page.getByLabel(/Filter Kelas/i)).toHaveCount(0);
  await expect(page.getByLabel(/Filter Semester/i)).toHaveCount(0);
  await expect(page.getByLabel(/Filter Mata Kuliah/i)).toHaveCount(0);
  await expect(page.getByText("Daftar peserta untuk input nilai belum tersedia.")).toBeVisible();
  await captureGradeState(page, "empty-roster");
}

async function openGradeTabFromClassDetail(page: Page, fixture: ClassGradesFixture): Promise<void> {
  await page.goto(`/kelas/${fixture.classId}`, { waitUntil: "networkidle" });
  await page
    .getByRole("navigation", { name: "Navigasi detail kelas" })
    .getByRole("link", { name: "Input Nilai" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/nilai$`));
  await expect(page.getByRole("heading", { name: "Input Nilai" })).toBeVisible();
}

async function saveNumericAndVerifyInvalid(page: Page, fixture: ClassGradesFixture): Promise<void> {
  const { alpha, beta, gamma, other } = fixture.students;

  await expect(
    page.getByText("Belum ada nilai tersimpan untuk mahasiswa pada kelas ini."),
  ).toBeVisible();
  await expect(page.getByText(other.name)).toHaveCount(0);
  await captureGradeState(page, "no-saved-grades");

  await verifyThresholdConversions(page, alpha);
  await page.getByLabel(`Nilai angka untuk ${beta.name}`).fill("85");

  const footer = page.getByTestId("grade-sheet-footer");

  await expect(footer).toContainText("3 mahasiswa");
  await expect(footer).toContainText("2 perubahan siap disimpan");
  await footer.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "2 perubahan nilai berhasil disimpan." }),
  ).toBeVisible();
  await expect(studentRow(page, alpha)).toContainText("Tersimpan");
  await expect(studentRow(page, beta)).toContainText("Tersimpan");
  await expect(studentRow(page, gamma)).toContainText("Kosong");
  await captureGradeState(page, "saved-numeric");

  const gammaInput = page.getByLabel(`Nilai angka untuk ${gamma.name}`);

  await gammaInput.fill("101");
  await page.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(page.getByRole("alert").first()).toContainText(
    "Periksa kembali baris nilai yang ditandai sebelum menyimpan.",
  );
  await expect(studentRow(page, gamma)).toHaveAttribute("data-invalid", "true");
  await expect(studentRow(page, gamma).getByRole("alert")).toContainText(
    "Nilai angka maksimal 100.",
  );
  await expect(gammaInput).toHaveValue("101");
  await captureGradeState(page, "invalid-grade-refused");

  await gammaInput.fill("");
}

async function saveDirectLetterAndReopen(page: Page, fixture: ClassGradesFixture): Promise<void> {
  const { alpha, beta, gamma } = fixture.students;

  await page.getByLabel("Jenis input nilai").selectOption("huruf");

  const gammaSelect = page.getByLabel(`Nilai huruf untuk ${gamma.name}`);

  await expect(gammaSelect.locator("option")).toHaveText([
    "Pilih nilai",
    "A",
    "B+",
    "B",
    "C+",
    "C",
    "D",
    "E",
  ]);
  await gammaSelect.selectOption("B+");
  await expect(page.getByLabel(`Nilai angka kosong untuk ${gamma.name}`)).toHaveText("—");
  await page.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
  ).toBeVisible();

  await page.goto("/kelas", { waitUntil: "networkidle" });
  await openGradeTabFromClassDetail(page, fixture);

  await expect(page.getByLabel(`Nilai angka untuk ${alpha.name}`)).toHaveValue("0");
  await expect(page.getByLabel(`Huruf untuk ${alpha.name}`)).toHaveText("E");
  await expect(page.getByLabel(`Nilai angka untuk ${beta.name}`)).toHaveValue("85");
  await expect(page.getByLabel(`Huruf untuk ${beta.name}`)).toHaveText("A");
  await expect(page.getByLabel(`Nilai angka untuk ${gamma.name}`)).toHaveValue("");
  await expect(page.getByLabel(`Nilai angka kosong untuk ${gamma.name}`)).toContainText("—");
  await expect(page.getByLabel(`Huruf untuk ${gamma.name}`)).toHaveText("B+");
  await expect(studentRow(page, gamma)).toContainText("Nilai huruf");
  await captureGradeState(page, "reopened-persisted-grades");
}

async function verifyRosterConflictPreservesDraftAndRetries(
  page: Page,
  databaseUrl: string,
  administratorId: string,
  fixture: ClassGradesFixture,
): Promise<void> {
  const { alpha, beta, gamma, delta } = fixture.students;
  const betaInput = page.getByLabel(`Nilai angka untuk ${beta.name}`);

  await betaInput.fill("91.5");
  await enrollConflictStudent(databaseUrl, administratorId, fixture.classId, delta.id);
  await page.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Lembar nilai berubah. Muat ulang dan tinjau perubahan." }),
  ).toBeVisible();
  await expect(studentRow(page, delta)).toBeVisible();
  await expect(betaInput).toHaveValue("91.5");
  await expect(page.getByLabel(`Huruf untuk ${beta.name}`)).toHaveText("A");
  await expect(studentRow(page, beta)).toContainText("Belum disimpan");
  await captureGradeState(page, "conflict-draft-preserved");

  await page.getByRole("button", { name: "Simpan nilai" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
  ).toBeVisible();

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByLabel(`Nilai angka untuk ${beta.name}`)).toHaveValue("91.5");
  await expect(page.getByLabel(`Huruf untuk ${beta.name}`)).toHaveText("A");
  await expect(page.getByLabel(`Nilai angka untuk ${alpha.name}`)).toHaveValue("0");
  await expect(page.getByLabel(`Huruf untuk ${alpha.name}`)).toHaveText("E");
  await expect(page.getByLabel(`Huruf untuk ${gamma.name}`)).toHaveText("B+");
  await expect(studentRow(page, delta)).toContainText("Kosong");
  await captureGradeState(page, "after-conflict-retry-saved");
}

test("AC-OP-003.01 AC-OP-003.02 AC-OP-003.03 AC-OP-003.04 AC-OP-003.05 AC-OP-003.06 AC-OP-003.07 wires grade sheet persistence and conflict recovery", async ({
  page,
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassGradesFixture(config.DATABASE_URL, session.user.id);

  try {
    await verifyEmptyClassState(page, fixture);
    await openGradeTabFromClassDetail(page, fixture);
    await saveNumericAndVerifyInvalid(page, fixture);
    await saveDirectLetterAndReopen(page, fixture);
    await verifyRosterConflictPreservesDraftAndRetries(
      page,
      config.DATABASE_URL,
      session.user.id,
      fixture,
    );
  } finally {
    await cleanupClassGradesFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});

test("SEC-01 redirects unauthenticated visitors on the grade sheet tab to login", async ({
  page,
}) => {
  await page.goto("/kelas/bcd15fab-903c-4a44-9d90-bef74919953c/nilai", {
    waitUntil: "networkidle",
  });
  await expect(page).toHaveURL(/\/login$/);
});
