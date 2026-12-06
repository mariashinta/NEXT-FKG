import { expect, test } from "@playwright/test";
import {
  cleanupClassInformationFixture,
  createClassInformationFixture,
} from "./fixtures/class-information";
import {
  captureClassListState,
  cleanupClassListMutationFixture,
  seedClassListFixture,
  seedClassListMutationFixture,
} from "./fixtures/class-list-summary";
import type { ClassListFixture, ClassListMutationFixture } from "./fixtures/class-list-summary";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

test("AC-KL-003.01 AC-KL-003.05 AC-KL-004.01 AC-KL-004.03 refreshes PJMK and participant summaries after mutations", async ({
  page,
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassInformationFixture(config.DATABASE_URL, session.user.id);

  let summary: ClassListFixture | undefined;
  let mutationFixture: ClassListMutationFixture | undefined;

  try {
    summary = await seedClassListFixture(config.DATABASE_URL, session.user.id, fixture);
    mutationFixture = await seedClassListMutationFixture(
      config.DATABASE_URL,
      session.user.id,
      fixture,
    );
    const listUrl = `/kelas?semesterId=${fixture.semesterId}&programId=${fixture.programId}`;

    await page.goto(listUrl, { waitUntil: "networkidle" });
    const initialRow = page.getByRole("row").filter({ hasText: summary.className });
    await expect(initialRow).toBeVisible();
    await expect(initialRow).toContainText("Belum ditetapkan");
    await expect(initialRow.getByRole("cell").nth(3)).toHaveText("0");
    await captureClassListState(page, "before-summary-mutations");

    await page.goto(`/kelas/${summary.classId}/mahasiswa`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Tambah Peserta" }).click();
    const enrollmentDialog = page.getByRole("dialog", { name: "Tambah Peserta" });

    const studentChoice = enrollmentDialog.getByRole("checkbox", {
      name: `${mutationFixture.student.nim} — ${mutationFixture.student.name}`,
    });

    await expect(studentChoice).toBeVisible();
    await studentChoice.check();
    await enrollmentDialog.getByRole("button", { name: "Simpan pilihan" }).click();
    await expect(enrollmentDialog).toBeHidden();
    await expect(page.getByText("Jumlah peserta aktif: 1")).toBeVisible();

    await page.goto(listUrl, { waitUntil: "networkidle" });
    const rosterUpdatedRow = page.getByRole("row").filter({ hasText: summary.className });
    await expect(rosterUpdatedRow.getByRole("cell").nth(3)).toHaveText("1");
    await expect(rosterUpdatedRow).toContainText("Belum ditetapkan");
    await captureClassListState(page, "participant-count-refreshed");

    await page.goto(`/kelas/${summary.classId}/dosen`, { waitUntil: "networkidle" });
    const pjmkDepartment = page.getByRole("combobox", { name: "Filter departemen PJMK" });
    const pjmkSelect = page.getByRole("combobox", { name: "Pilih dosen PJMK" });
    await pjmkDepartment.selectOption(mutationFixture.pjmk.department);
    await pjmkSelect.selectOption(mutationFixture.pjmk.id);
    await page.getByRole("button", { name: "Simpan penugasan" }).click();
    await expect(
      page
        .getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" })
        .locator("div.rounded-xl"),
    ).toContainText(mutationFixture.pjmk.name);

    await page.goto(listUrl, { waitUntil: "networkidle" });
    const pjmkUpdatedRow = page.getByRole("row").filter({ hasText: summary.className });
    await expect(pjmkUpdatedRow).toContainText(mutationFixture.pjmk.name);
    await expect(pjmkUpdatedRow.getByRole("cell").nth(3)).toHaveText("1");

    await page.goto(`/kelas/${summary.classId}/dosen`, { waitUntil: "networkidle" });
    await pjmkDepartment.selectOption(mutationFixture.replacementPjmk.department);
    await pjmkSelect.selectOption(mutationFixture.replacementPjmk.id);
    await page.getByRole("button", { name: "Simpan penugasan" }).click();
    await expect(
      page
        .getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" })
        .locator("div.rounded-xl"),
    ).toContainText(mutationFixture.replacementPjmk.name);

    await page.goto(listUrl, { waitUntil: "networkidle" });
    const latestSummaryRow = page.getByRole("row").filter({ hasText: summary.className });
    await expect(latestSummaryRow).toContainText(mutationFixture.replacementPjmk.name);
    await expect(latestSummaryRow).not.toContainText(mutationFixture.pjmk.name);
    await expect(latestSummaryRow.getByRole("cell").nth(3)).toHaveText("1");
    await captureClassListState(page, "latest-pjmk-and-count");
  } finally {
    if (summary && mutationFixture) {
      await cleanupClassListMutationFixture(
        config.DATABASE_URL,
        session.user.id,
        summary.classId,
        mutationFixture,
      );
    }

    await cleanupClassInformationFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});
