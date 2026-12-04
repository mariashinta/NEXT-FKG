import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  cleanupLecturerManagementFixture,
  createLecturerAssignmentReference,
  createLecturerOverflowFixture,
  lecturerAssignmentExists,
  type LecturerAssignmentReference,
} from "./fixtures/lecturer-management";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

function uniqueNip(): string {
  return "E2E" + randomUUID().replaceAll("-", "").slice(0, 18).toUpperCase();
}

async function addLecturer(page: Page, nip: string, name: string): Promise<void> {
  await page.getByRole("button", { name: "Tambah dosen" }).click();
  const dialog = page.getByRole("dialog", { name: "Tambah dosen" });
  await dialog.getByLabel("NIP").fill(nip);
  await dialog.getByLabel("Nama dosen").fill(name);
  await dialog.getByLabel("Departemen").fill("Departemen E2E");
  await dialog.getByRole("button", { name: "Simpan dosen" }).click();
  await expect(dialog).toBeHidden();
}

test("AC-MD-006.01 creates an active lecturer that remains available after reload", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const nip = uniqueNip();
  const name = "Dosen E2E " + nip.slice(-6);

  try {
    await page.goto("/master-data/dosen");
    await addLecturer(page, nip, name);

    const row = page.getByRole("row", { name: new RegExp(nip + ".*" + name + ".*Aktif") });
    await expect(row).toBeVisible();
    await page.reload();
    await expect(row).toBeVisible();
  } finally {
    await cleanupLecturerManagementFixture(DATABASE_URL, session.user.id, nip);
  }
});

test("AC-MD-006.02 rejects a duplicate NIP without replacing the saved lecturer", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const nip = uniqueNip();

  try {
    await page.goto("/master-data/dosen");
    await addLecturer(page, nip, "Dosen Asli " + nip.slice(-6));
    const savedRow = page.getByRole("row").filter({ hasText: nip });
    await expect(savedRow).toBeVisible();

    await page.getByRole("button", { name: "Tambah dosen" }).click();
    const dialog = page.getByRole("dialog", { name: "Tambah dosen" });
    await dialog.getByLabel("NIP").fill(nip);
    await dialog.getByLabel("Nama dosen").fill("Dosen Duplikat");
    await dialog.getByLabel("Departemen").fill("Departemen E2E");
    await dialog.getByRole("button", { name: "Simpan dosen" }).click();

    await expect(dialog.getByRole("alert")).toHaveText(
      "NIP sudah digunakan dosen lain. NIP harus unik.",
    );
    await expect(savedRow).toHaveCount(1);
    await page.reload();
    await expect(page.getByRole("row").filter({ hasText: nip })).toHaveCount(1);
  } finally {
    await cleanupLecturerManagementFixture(DATABASE_URL, session.user.id, nip);
  }
});

test("AC-MD-006.03 saves lecturer status changes through the edit dialog", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const nip = uniqueNip();
  const name = "Dosen Status " + nip.slice(-6);

  try {
    await page.goto("/master-data/dosen");
    await addLecturer(page, nip, name);
    await expect(page.getByRole("row").filter({ hasText: nip })).toBeVisible();

    await page.getByRole("button", { name: "Ubah " + nip }).click();
    const dialog = page.getByRole("dialog", { name: "Ubah data dosen" });
    await expect(dialog.getByLabel("Status dosen")).toHaveValue("true");
    await dialog.getByLabel("Status dosen").selectOption("false");
    await dialog.getByRole("button", { name: "Simpan perubahan" }).click();

    const inactiveRow = page.getByRole("row", {
      name: new RegExp(nip + ".*" + name + ".*Tidak aktif"),
    });

    await expect(inactiveRow).toBeVisible();
    await expect.poll(() => new URL(page.url()).searchParams.get("search")).toBe(nip);

    const verificationPage = await page.context().newPage();

    try {
      await verificationPage.goto("/master-data/dosen?search=" + encodeURIComponent(nip));
      await expect(
        verificationPage.getByRole("row", {
          name: new RegExp(nip + ".*" + name + ".*Tidak aktif"),
        }),
      ).toBeVisible();
    } finally {
      await verificationPage.close();
    }
  } finally {
    await cleanupLecturerManagementFixture(DATABASE_URL, session.user.id, nip);
  }
});

test("AC-MD-006.04 refuses to delete a lecturer with a preserved class assignment", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const nip = uniqueNip();
  const name = "Dosen Ditugaskan " + nip.slice(-6);
  let assignment: LecturerAssignmentReference | undefined;

  try {
    await page.goto("/master-data/dosen");
    await addLecturer(page, nip, name);
    await expect(page.getByRole("row").filter({ hasText: nip })).toBeVisible();
    assignment = await createLecturerAssignmentReference(DATABASE_URL, session.user.id, nip);

    await page.getByRole("button", { name: "Hapus " + nip }).click();
    const dialog = page.getByRole("dialog", { name: "Konfirmasi penghapusan" });
    await dialog.getByRole("button", { name: "Konfirmasi hapus" }).click();

    await expect(dialog.getByRole("alert")).toHaveText(
      "Dosen masih ditugaskan dan tidak dapat dihapus.",
    );
    await expect(page.getByRole("row").filter({ hasText: nip })).toBeVisible();
    await expect(lecturerAssignmentExists(DATABASE_URL, session.user.id, assignment)).resolves.toBe(
      true,
    );

    await page.reload();
    await expect(page.getByRole("row").filter({ hasText: nip })).toBeVisible();
  } finally {
    await cleanupLecturerManagementFixture(DATABASE_URL, session.user.id, nip, assignment);
  }
});

test("review F1 includes departments after the first hundred lecturers", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const department = "Departemen Setelah Seratus " + randomUUID().slice(0, 8);
  const fixture = await createLecturerOverflowFixture(DATABASE_URL, session.user.id, department);

  try {
    await page.goto("/master-data/dosen");

    const summary = page.getByRole("region", { name: "Ringkasan dosen" });
    await expect(
      summary
        .locator("article")
        .filter({ hasText: "Departemen" })
        .getByText(String(fixture.departmentCountBefore + 2), { exact: true }),
    ).toBeVisible();

    const departmentFilter = page.getByRole("combobox", { name: "Filter departemen" });
    await expect(
      departmentFilter.getByRole("option", { name: department, exact: true }),
    ).toHaveCount(1);
    await departmentFilter.selectOption(department);
    await expect(page.getByRole("row", { name: new RegExp(fixture.nips[100]) })).toBeVisible();
  } finally {
    await cleanupLecturerManagementFixture(DATABASE_URL, session.user.id, fixture.nips);
  }
});
