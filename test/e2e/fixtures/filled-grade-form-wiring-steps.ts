import { expect, type Locator, type Page } from "@playwright/test";
import type { FilledGradeFormFixture } from "./filled-grade-form";
import {
  assertDownloadedFilledGradeFormPdf,
  assertDownloadedFilledGradeFormXlsx,
  type ExpectedFilledGradeFormContents,
} from "./filled-grade-form-file-assertions";
import {
  captureFilledGradeFormWiringState,
  downloadFilledGradeForm,
  upsertNumericGradeInDb,
} from "./filled-grade-form-wiring";

export function previewRegion(page: Page): Locator {
  return page.getByRole("region", { name: "Pratinjau Formulir Nilai Terisi" });
}

function previewRow(article: Locator, nim: string, name: string): Locator {
  return article.getByRole("row", { name: new RegExp(`${nim}.*${name}`) });
}

function buildExpectedContents(
  fixture: FilledGradeFormFixture,
  grades: Array<[number | null, string | null]>,
  excludedText?: string[],
): ExpectedFilledGradeFormContents {
  return {
    className: fixture.className,
    courseLabel: `${fixture.courseCode} - ${fixture.courseName}`,
    programName: fixture.programName,
    pjmk: { name: fixture.lecturerNames[0], nip: fixture.lecturerNips[0] },
    pengampu: [{ name: fixture.lecturerNames[1], nip: fixture.lecturerNips[1] }],
    students: fixture.studentIds.map((_, index) => ({
      nim: fixture.studentNims[index] ?? "",
      name: fixture.studentNames[index] ?? "",
      numericGrade: grades[index]?.[0] ?? null,
      letterGrade: grades[index]?.[1] ?? null,
    })),
    excludedText,
  };
}

async function assertPreviewCells(
  article: Locator,
  fixture: FilledGradeFormFixture,
  grades: Array<[string, string]>,
): Promise<void> {
  for (const [index, [numericText, letterText]] of grades.entries()) {
    const row = previewRow(
      article,
      fixture.studentNims[index] ?? "",
      fixture.studentNames[index] ?? "",
    );

    await expect(row.getByRole("cell").nth(3)).toHaveText(numericText);
    await expect(row.getByRole("cell").nth(4)).toHaveText(letterText);
  }
}

export async function saveInitialGradesAndVerifyUpdate(
  page: Page,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  await page.getByLabel(`Nilai angka untuk ${fixture.studentNames[0]}`).fill("0");
  await page.getByLabel("Jenis input nilai").selectOption("huruf");
  await page.getByLabel(`Nilai huruf untuk ${fixture.studentNames[1]}`).selectOption("B+");
  await page.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "2 perubahan nilai berhasil disimpan." }),
  ).toBeVisible({ timeout: 15_000 });

  const article = previewRegion(page).getByRole("article", {
    name: "Isi dokumen Formulir Nilai Terisi",
  });

  await expect(article).toBeVisible();
  await assertPreviewCells(article, fixture, [
    ["0", "E"],
    ["—", "B+"],
    ["—", "—"],
  ]);

  await page.getByLabel("Jenis input nilai").selectOption("angka");
  const thirdInput = page.getByLabel(`Nilai angka untuk ${fixture.studentNames[2]}`);
  await thirdInput.fill("77");
  await assertPreviewCells(article, fixture, [
    ["0", "E"],
    ["—", "B+"],
    ["—", "—"],
  ]);
  await thirdInput.fill("");
  await captureFilledGradeFormWiringState(page, "saved-initial");

  await page.getByLabel(`Nilai angka untuk ${fixture.studentNames[0]}`).fill("90");
  await page.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
  ).toBeVisible({ timeout: 15_000 });
  await assertPreviewCells(article, fixture, [
    ["90", "A"],
    ["—", "B+"],
    ["—", "—"],
  ]);
  await captureFilledGradeFormWiringState(page, "updated-preview");

  const updatedExpectation = buildExpectedContents(
    fixture,
    [
      [90, "A"],
      [null, "B+"],
      [null, null],
    ],
    [`${fixture.studentNims[0]} ${fixture.studentNames[0]} 0 E`],
  );

  const pdfDownload = await downloadFilledGradeForm(page, fixture.classId, "pdf");
  expect(pdfDownload.suggestedFilename()).toMatch(/^NILAI_.*\.pdf$/);
  await assertDownloadedFilledGradeFormPdf(pdfDownload, updatedExpectation);

  const xlsxDownload = await downloadFilledGradeForm(page, fixture.classId, "xlsx");
  expect(xlsxDownload.suggestedFilename()).toMatch(/^NILAI_.*\.xlsx$/);
  await assertDownloadedFilledGradeFormXlsx(xlsxDownload, updatedExpectation);
}

export async function verifyLivePrintRefreshAndExportsAfterDbUpdate(
  page: Page,
  databaseUrl: string,
  administratorId: string,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  await upsertNumericGradeInDb(
    databaseUrl,
    administratorId,
    fixture.classId,
    fixture.studentIds[2] ?? "",
    82.5,
    "B+",
  );

  await page.evaluate((nims) => {
    window.print = () => {
      const article = document.querySelector(
        'article[aria-label="Isi dokumen Formulir Nilai Terisi"]',
      );

      const snapshot = nims.map((nim) => {
        const row = Array.from(article?.querySelectorAll("tbody tr") ?? []).find(
          (candidate) => candidate.children.item(1)?.textContent === nim,
        );

        return [row?.children.item(3)?.textContent, row?.children.item(4)?.textContent];
      });

      document.documentElement.setAttribute("data-printed-grade-form", JSON.stringify(snapshot));
    };
  }, fixture.studentNims);

  await previewRegion(page).getByRole("button", { name: "Print" }).click();

  await expect(page.locator("html")).toHaveAttribute(
    "data-printed-grade-form",
    JSON.stringify([
      ["90", "A"],
      ["—", "B+"],
      ["82.5", "B+"],
    ]),
  );

  const finalExpectation = buildExpectedContents(fixture, [
    [90, "A"],
    [null, "B+"],
    [82.5, "B+"],
  ]);

  const pdfDownload = await downloadFilledGradeForm(page, fixture.classId, "pdf");
  await assertDownloadedFilledGradeFormPdf(pdfDownload, finalExpectation);

  const xlsxDownload = await downloadFilledGradeForm(page, fixture.classId, "xlsx");
  await assertDownloadedFilledGradeFormXlsx(xlsxDownload, finalExpectation);
}
