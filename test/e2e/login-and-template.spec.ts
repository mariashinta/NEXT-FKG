import { expect, test } from "@playwright/test";

test("AC-AUTH-001.03 redirects private pages and refuses private downloads without a session", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();

  const downloadResponse = await page.request.get(
    "/api/master-data/imports/student/template?format=csv",
  );

  expect(downloadResponse.status()).toBe(401);
  expect(downloadResponse.headers()["cache-control"]).toContain("no-store");
  await expect(downloadResponse.json()).resolves.toMatchObject({
    error: { code: "UNAUTHENTICATED" },
  });

  const sameOriginMutationResponse = await page.request.post("/api/master-data/imports/student", {
    headers: { origin: new URL(page.url()).origin },
  });

  const importMutationResponse = await page.request.post("/api/master-data/imports/student", {
    headers: { origin: "https://attacker.example" },
  });

  const archiveMutationResponse = await page.request.post(
    "/api/classes/00000000-0000-4000-8000-000000000001/archives",
    { headers: { origin: "https://attacker.example" } },
  );

  expect(sameOriginMutationResponse.status()).toBe(401);
  expect(importMutationResponse.status()).toBe(403);
  expect(archiveMutationResponse.status()).toBe(403);
});
