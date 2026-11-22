import { expect, test } from "@playwright/test";

test("Administrator dapat membuka halaman masuk dan mengunduh templat CSV", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();

  const downloadResponse = await page.request.get(
    "/api/master-data/imports/student/template?format=csv",
  );

  expect(downloadResponse.ok()).toBe(true);
  expect(downloadResponse.headers()["content-type"]).toContain("text/csv");
  await expect(downloadResponse.text()).resolves.toContain("nim,nama,kode_prodi");
});
