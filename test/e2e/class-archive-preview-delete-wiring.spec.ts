import { expect, test } from "@playwright/test";
import { captureArchivePreviewDeleteState } from "./fixtures/class-archive-preview-delete-helpers";
import {
  uploadThreeClassAArchiveVersions,
  verifyPreviewPdfImageAndFailures,
} from "./fixtures/class-archive-preview-steps";
import { verifyVersionAndFinalDeleteLifecycle } from "./fixtures/class-archive-preview-delete-steps";
import {
  CLASS_B_SEED_PDF_BYTES,
  readArchiveTestEnvironment,
  verifySeaweedFsArchiveObject,
} from "./fixtures/class-archive-storage-helpers";
import {
  cleanupClassArchiveWiringFixture,
  createClassArchiveWiringFixture,
  seedClassArchiveWiringFixture,
} from "./fixtures/class-archive-wiring";
import { verifyGlobalArchiveMenuReadOnly } from "./fixtures/class-archive-wiring-steps";
import { signInAsQaAdmin } from "./fixtures/qa-admin";

test("SEC-01 AC-AR-004.01 AC-AR-004.02 refuses unauthenticated preview HTTP requests and expired browser preview sessions", async ({
  page,
}) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = createClassArchiveWiringFixture();

  await seedClassArchiveWiringFixture(environment, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classBId}/arsip`, { waitUntil: "networkidle" });
    await expect(
      page.getByRole("button", { name: `Pratinjau ${fixture.classBSeedFileName}` }),
    ).toBeVisible();

    await page.context().clearCookies();

    const previewPath = `/api/classes/${fixture.classBId}/archives/${fixture.classBSeedArchiveId}/preview`;
    const directUnauth = await page.request.get(previewPath);

    expect(directUnauth.status()).toBe(401);
    expect(directUnauth.headers()["cache-control"]).toContain("no-store");
    await expect(directUnauth.json()).resolves.toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });

    const browserResponsePromise = page.waitForResponse((response) =>
      response.url().includes(previewPath),
    );

    await page.getByRole("button", { name: `Pratinjau ${fixture.classBSeedFileName}` }).click();

    const browserResponse = await browserResponsePromise;
    expect(browserResponse.status()).toBe(401);
    expect(browserResponse.headers()["cache-control"]).toContain("no-store");

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("alert")).toContainText(/Sesi/i);
    await expect(dialog.getByRole("button", { name: "Coba lagi" })).toHaveCount(0);
    await expect(dialog.locator("iframe")).toHaveCount(0);
    await expect(dialog.getByRole("img")).toHaveCount(0);
    await captureArchivePreviewDeleteState(page, "unauthenticated-preview");

    await dialog.getByRole("button", { name: "Tutup", exact: true }).click();
  } finally {
    await cleanupClassArchiveWiringFixture(environment, fixture, []);
  }
});

test("AC-AR-003.04 AC-AR-004.01 AC-AR-004.02 AC-AR-004.04 previews PDF and images, handles transient failures, deletes one version then the last version, and restores Menunggu", async ({
  page,
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = createClassArchiveWiringFixture();
  const createdKeys: string[] = [];

  await seedClassArchiveWiringFixture(environment, session.user.id, fixture);

  try {
    await verifyGlobalArchiveMenuReadOnly(page);
    await page.goto(`/kelas/${fixture.classAId}/arsip`, { waitUntil: "networkidle" });

    const keyByFileName = await uploadThreeClassAArchiveVersions(
      page,
      environment,
      fixture.classAId,
      createdKeys,
    );

    await verifyPreviewPdfImageAndFailures(page, fixture);
    await verifyVersionAndFinalDeleteLifecycle(page, environment, fixture, keyByFileName);

    await page.goto(`/kelas/${fixture.classBId}/arsip`, { waitUntil: "networkidle" });
    await expect(page.getByRole("table", { name: "Riwayat dokumen terunggah" })).toContainText(
      fixture.classBSeedFileName,
    );
    await verifySeaweedFsArchiveObject(
      environment,
      fixture.classBSeedObjectKey,
      CLASS_B_SEED_PDF_BYTES,
    );
  } finally {
    await cleanupClassArchiveWiringFixture(environment, fixture, createdKeys);
  }
});
