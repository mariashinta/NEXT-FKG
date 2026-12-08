import { expect, test, type Page } from "@playwright/test";
import {
  cleanupFilledGradeFormFixture,
  createFilledGradeFormFixture,
  seedFilledGradeFormFixture,
  type FilledGradeFormFixture,
} from "./fixtures/filled-grade-form";
import {
  captureFilledGradeFormWiringState,
  clearFilledGradeFormGradesInDb,
  upsertNumericGradeInDb,
} from "./fixtures/filled-grade-form-wiring";
import {
  previewRegion,
  saveInitialGradesAndVerifyUpdate,
  verifyLivePrintRefreshAndExportsAfterDbUpdate,
} from "./fixtures/filled-grade-form-wiring-steps";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function verifyEmptyAndNoSavedGradesWiring(
  page: Page,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  await page.goto(`/kelas/${fixture.emptyClassId}/nilai`, { waitUntil: "networkidle" });
  const emptyPreview = previewRegion(page);

  await expect(emptyPreview).toContainText("Kelas belum memiliki peserta aktif.");
  await expect(emptyPreview.getByRole("button", { name: "Print" })).toBeDisabled();
  await expect(emptyPreview.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();

  const emptyRosterResponse = await page.request.get(
    `/api/classes/${fixture.emptyClassId}/documents/filled-grade-form?format=pdf`,
  );

  expect(emptyRosterResponse.status()).toBe(422);
  expect(emptyRosterResponse.headers()["cache-control"]).toContain("no-store");
  await expect(emptyRosterResponse.json()).resolves.toMatchObject({
    error: { code: "EMPTY_ROSTER" },
  });

  await page.goto(`/kelas/${fixture.classId}/nilai`, { waitUntil: "networkidle" });
  const preview = previewRegion(page);

  await expect(preview.getByRole("status")).toContainText(
    "Belum ada nilai tersimpan untuk peserta aktif.",
  );
  await expect(
    preview.getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
  ).toHaveCount(0);
  await expect(preview.getByRole("button", { name: "Print" })).toBeDisabled();
  await expect(preview.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  await captureFilledGradeFormWiringState(page, "no-saved-grades");

  for (const format of ["pdf", "xlsx"] as const) {
    const noGradesResponse = await page.request.get(
      `/api/classes/${fixture.classId}/documents/filled-grade-form?format=${format}`,
    );

    expect(noGradesResponse.status()).toBe(422);
    expect(noGradesResponse.headers()["cache-control"]).toContain("no-store");
    await expect(noGradesResponse.json()).resolves.toMatchObject({
      error: { code: "NO_SAVED_GRADES" },
    });
  }
}

async function verifyRetryAndNoSavedGradesRefusal(
  page: Page,
  databaseUrl: string,
  administratorId: string,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  const endpointPattern = `**/api/classes/${fixture.classId}/documents/filled-grade-form*`;
  let failOnce = true;

  await page.route(endpointPattern, async (route) => {
    if (failOnce) {
      failOnce = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "DEPENDENCY_UNAVAILABLE",
            message: "Layanan dokumen belum siap. Coba lagi.",
          },
        }),
      });

      return;
    }

    await route.continue();
  });

  const preview = previewRegion(page);
  await preview.getByRole("button", { name: "Unduh Dokumen" }).click();
  await expect(preview.getByRole("alert")).toContainText("Layanan dokumen belum siap. Coba lagi.");
  await captureFilledGradeFormWiringState(page, "download-error");

  const retryDownloadPromise = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Coba lagi" }).click();
  const retryDownload = await retryDownloadPromise;
  expect(retryDownload.suggestedFilename()).toMatch(/^NILAI_.*\.xlsx$/);
  await page.unroute(endpointPattern);

  await clearFilledGradeFormGradesInDb(databaseUrl, administratorId, fixture.classId);
  await page.evaluate(() => {
    document.documentElement.removeAttribute("data-printed-grade-form");
    window.print = () => document.documentElement.setAttribute("data-printed-grade-form", "opened");
  });

  await preview.getByRole("button", { name: "Print" }).click();
  await expect(preview.getByRole("status")).toContainText(
    "Belum ada nilai tersimpan untuk peserta aktif.",
  );
  expect(await page.locator("html").getAttribute("data-printed-grade-form")).toBeNull();
  await expect(preview.getByRole("button", { name: "Print" })).toBeDisabled();
  await expect(preview.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  await captureFilledGradeFormWiringState(page, "empty-after-print-refresh");

  await upsertNumericGradeInDb(
    databaseUrl,
    administratorId,
    fixture.classId,
    fixture.studentIds[0] ?? "",
    85,
    "A",
  );
  await page.reload({ waitUntil: "networkidle" });
  await clearFilledGradeFormGradesInDb(databaseUrl, administratorId, fixture.classId);
  await preview.getByRole("button", { name: "Unduh Dokumen" }).click();

  await expect(preview.getByRole("status")).toContainText(
    "Belum ada nilai tersimpan untuk peserta aktif.",
  );
  await expect(
    preview.getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
  ).toHaveCount(0);
  await expect(preview.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  await captureFilledGradeFormWiringState(page, "empty-after-download-refusal");
}

test("SEC-01 refuses unauthenticated filled-grade-form downloads and page visits", async ({
  page,
}) => {
  const randomClassId = "bcd15fab-903c-4a44-9d90-bef74919953c";

  await page.goto(`/kelas/${randomClassId}/nilai`, { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login$/);

  for (const format of ["pdf", "xlsx"] as const) {
    const response = await page.request.get(
      `/api/classes/${randomClassId}/documents/filled-grade-form?format=${format}`,
    );

    expect(response.status()).toBe(401);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
});

test("AC-OP-003.07 AC-OP-004.01 AC-OP-004.02 wires empty refusal, save/edit refreshes, Print refresh, and PDF/XLSX exports", async ({
  page,
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createFilledGradeFormFixture();

  await seedFilledGradeFormFixture(environment.DATABASE_URL, session.user.id, fixture, false);

  try {
    await verifyEmptyAndNoSavedGradesWiring(page, fixture);
    await saveInitialGradesAndVerifyUpdate(page, fixture);
    await verifyLivePrintRefreshAndExportsAfterDbUpdate(
      page,
      environment.DATABASE_URL,
      session.user.id,
      fixture,
    );
    await verifyRetryAndNoSavedGradesRefusal(
      page,
      environment.DATABASE_URL,
      session.user.id,
      fixture,
    );
  } finally {
    await cleanupFilledGradeFormFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
