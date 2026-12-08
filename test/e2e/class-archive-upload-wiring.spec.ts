import { expect, test } from "@playwright/test";
import {
  VALID_PDF_V1_BYTES,
  readArchiveTestEnvironment,
} from "./fixtures/class-archive-storage-helpers";
import { verifyVersionsDhunAndIsolation } from "./fixtures/class-archive-version-steps";
import {
  cleanupClassArchiveWiringFixture,
  createClassArchiveWiringFixture,
  seedClassArchiveWiringFixture,
} from "./fixtures/class-archive-wiring";
import {
  verifyFirstFailureAndPendingRecovery,
  verifyGlobalArchiveMenuReadOnly,
  verifyInitialAndInvalidFiles,
} from "./fixtures/class-archive-wiring-steps";
import { signInAsQaAdmin } from "./fixtures/qa-admin";

test("SEC-01 redirects unauthenticated class archive access and refuses unauthenticated multipart uploads", async ({
  page,
}) => {
  test.setTimeout(90_000);

  const randomClassId = "bcd15fab-903c-4a44-9d90-bef74919953c";

  await page.goto(`/kelas/${randomClassId}/arsip`, { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login$/);

  const origin = new URL(page.url()).origin;

  const response = await page.request.post(`/api/classes/${randomClassId}/archives`, {
    headers: { origin },
    multipart: {
      kind: "dhk",
      requestId: "11111111-1111-4111-8111-111111111111",
      file: {
        name: "unauth.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(VALID_PDF_V1_BYTES),
      },
    },
  });

  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");

  const crossOrigin = await page.request.post(`/api/classes/${randomClassId}/archives`, {
    headers: { origin: "https://attacker.example" },
    multipart: {
      kind: "dhk",
      requestId: "11111111-1111-4111-8111-111111111111",
      file: {
        name: "cross-origin.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(VALID_PDF_V1_BYTES),
      },
    },
  });

  expect(crossOrigin.status()).toBe(403);
  expect(crossOrigin.headers()["cache-control"]).toContain("no-store");
});

test("AC-AR-001.01 AC-AR-001.02 AC-AR-001.03 AC-AR-001.04 AC-AR-002.01 AC-AR-002.02 AC-AR-002.03 AC-AR-002.04 AC-AR-003.01 AC-AR-003.02 AC-AR-003.05 AC-AR-004.03 wires class archive upload, pending recovery, versioning, and class isolation", async ({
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
    await verifyInitialAndInvalidFiles(page, fixture.classAId);
    await verifyFirstFailureAndPendingRecovery(
      page,
      environment,
      session.user.id,
      fixture,
      createdKeys,
    );
    await verifyVersionsDhunAndIsolation(page, environment, fixture, createdKeys);
  } finally {
    await cleanupClassArchiveWiringFixture(environment, fixture, createdKeys);
  }
});
