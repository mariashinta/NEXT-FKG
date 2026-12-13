import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  activateDashboardFixtureSemesters,
  captureDashboardState,
  cleanupDashboardWiringFixture,
  denyDashboardCountsRead,
  seedDashboardWiringFixture,
} from "./fixtures/dashboard-wiring";
import {
  VALID_PDF_V1_BYTES,
  readArchiveTestEnvironment,
} from "./fixtures/class-archive-storage-helpers";
import { signInAsQaAdmin } from "./fixtures/qa-admin";

test("AC-UI-001.12 AC-DASH-001.01 AC-DASH-001.02 AC-UMUM.02 wires current dashboard counts and archive changes", async ({
  page,
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);

  await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = await seedDashboardWiringFixture(environment);

  try {
    const initialNavigation = page.goto("/dashboard", { waitUntil: "commit" });
    await initialNavigation;
    await captureDashboardState(page, "initial-zero");
    await page.waitForLoadState("networkidle");

    await expect(page.getByTestId("dashboard-program-count")).toHaveText(
      String(fixture.baselineProgramCount + 1),
    );
    await expect(page.getByTestId("dashboard-class-count")).toHaveText("0");
    await expect(page.getByTestId("dashboard-student-count")).toHaveText(
      String(fixture.baselineActiveStudentCount + 1),
    );
    await expect(page.getByTestId("dashboard-classes-empty")).toBeVisible();
    await expect(page.getByTestId("dashboard-archive-empty")).toBeVisible();
    await captureDashboardState(page, "empty");

    await activateDashboardFixtureSemesters(environment, fixture);
    await page.reload({ waitUntil: "networkidle" });

    await expect(page.getByTestId("dashboard-program-count")).toHaveText(
      String(fixture.baselineProgramCount + 1),
    );
    await expect(page.getByTestId("dashboard-class-count")).toHaveText("2");
    await expect(page.getByTestId("dashboard-student-count")).toHaveText(
      String(fixture.baselineActiveStudentCount + 1),
    );
    await expect(page.getByTestId("dashboard-archive-class-count")).toHaveText("2");
    await expect(page.getByTestId("dashboard-archive-dhk-count")).toHaveText("0");
    await expect(page.getByTestId("dashboard-archive-dhun-count")).toHaveText("0");
    await expect(page.getByTestId("dashboard-updated-at")).toContainText("Data diperbarui");

    const classRows = page.getByTestId("dashboard-class-row");
    await expect(classRows).toHaveCount(2);
    await expect(classRows.first()).toContainText(fixture.classGanjilName);
    await expect(classRows.first()).toContainText("Menunggu");
    await expect(classRows.last()).toContainText(fixture.classGenapName);
    await captureDashboardState(page, "two-active-semesters");

    const desktopViewport = page.viewportSize();

    if (!desktopViewport) {
      throw new Error("Expected a Dashboard viewport.");
    }

    await page.setViewportSize({ width: 390, height: desktopViewport.height });
    const table = page.getByTestId("dashboard-classes-card").getByRole("table");
    const scroller = table.locator("..");
    await expect(scroller).toHaveCSS("overflow-x", "auto");
    const lastColumn = table.getByRole("columnheader", { name: "Arsip" });
    await lastColumn.scrollIntoViewIfNeeded();
    await expect(lastColumn).toBeInViewport({ ratio: 0.99 });
    await page.setViewportSize(desktopViewport);

    const uploadResponse = await page.request.post(
      `/api/classes/${fixture.classGanjilId}/archives`,
      {
        headers: { origin: new URL(page.url()).origin },
        multipart: {
          kind: "dhk",
          requestId: randomUUID(),
          file: {
            name: `DHK_Dashboard_${fixture.suffix}.pdf`,
            mimeType: "application/pdf",
            buffer: Buffer.from(VALID_PDF_V1_BYTES),
          },
        },
      },
    );

    expect(uploadResponse.status()).toBe(201);
    expect(await uploadResponse.json()).toMatchObject({
      data: { status: "completed", archiveId: expect.any(String) },
    });

    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await expect(page.getByTestId("dashboard-archive-class-count")).toHaveText("2");
    await expect(page.getByTestId("dashboard-archive-dhk-count")).toHaveText("1");
    await expect(page.getByTestId("dashboard-archive-dhun-count")).toHaveText("0");
    await expect(page.getByTestId("dashboard-archive-complete-count")).toHaveText("0");
    await expect(page.getByTestId("dashboard-archive-pending-count")).toHaveText("2");
    await expect(page.getByTestId("dashboard-class-row").first()).toContainText("Sebagian");
    await captureDashboardState(page, "archive-updated");
  } finally {
    await cleanupDashboardWiringFixture(environment, fixture);
  }
});

test("AC-DASH-001.03 AC-UMUM.03 shows read failure and recovers through Coba lagi", async ({
  page,
}) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(15_000);

  await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const restoreDashboardRead = await denyDashboardCountsRead(environment);

  try {
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const error = page.getByRole("main").getByRole("alert");
    await expect(error).toContainText("Ringkasan dasbor belum dapat dimuat.");
    await expect(error).toContainText("Ringkasan dasbor belum dapat diproses. Silakan coba lagi.");
    await expect(page.getByTestId("dashboard-program-count")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Coba lagi" })).toBeEnabled();
    await captureDashboardState(page, "error");

    await restoreDashboardRead();

    const retryResponse = page.waitForResponse(
      (response) => response.url().includes("/dashboard") && response.request().method() === "GET",
    );

    await page.getByRole("button", { name: "Coba lagi" }).click();
    expect((await retryResponse).status()).toBe(200);

    await expect(page.getByTestId("dashboard-program-count")).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    await captureDashboardState(page, "recovered");
  } finally {
    await restoreDashboardRead();
  }
});
