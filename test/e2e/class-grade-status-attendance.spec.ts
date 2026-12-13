import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import {
  attendancePdfBuffer,
  createAttendanceLecturerFixture,
  removeAttendanceLecturerFixture,
  type AttendanceLecturerFixture,
} from "./fixtures/class-attendance";
import {
  cleanupClassGradesFixture,
  createClassGradesFixture,
  type ClassGradesFixture,
} from "./fixtures/class-grades";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function capture(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S6-13-${name}.png`, fullPage: true });
}

async function assertThreePagePrintout(popup: Page): Promise<void> {
  const printedPdf = await popup.pdf({ format: "A4", printBackground: true });
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loading = pdfjs.getDocument({ data: new Uint8Array(printedPdf) });

  try {
    const printedDocument = await loading.promise;

    expect(printedDocument.numPages).toBe(3);

    for (let index = 1; index <= printedDocument.numPages; index += 1) {
      const printedPage = await printedDocument.getPage(index);
      const operatorList = await printedPage.getOperatorList();

      expect(operatorList.fnArray).toContain(pdfjs.OPS.paintImageXObject);

      const content = await printedPage.getTextContent();

      expect(content.items).toHaveLength(0);
    }
  } finally {
    await loading.destroy();
  }
}

async function openClassTab(page: Page, classId: string, tab: "nilai" | "dosen"): Promise<void> {
  await page.goto(`/kelas/${classId}/${tab}`, { waitUntil: "networkidle" });
}

test("AC-UI-001.13 keeps grade status, scan history, and attendance totals per class", async ({
  browserName,
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  let fixture: ClassGradesFixture | null = null;
  let attendance: AttendanceLecturerFixture | null = null;

  try {
    fixture = await createClassGradesFixture(config.DATABASE_URL, session.user.id);
    attendance = await createAttendanceLecturerFixture(
      config.DATABASE_URL,
      session.user.id,
      fixture.classId,
    );

    await openClassTab(page, fixture.classId, "nilai");

    const alphaStatus = page.getByLabel(`Status nilai untuk ${fixture.students.alpha.name}`);
    const betaStatus = page.getByLabel(`Status nilai untuk ${fixture.students.beta.name}`);

    await expect(alphaStatus).toHaveValue("belum_input");
    await alphaStatus.selectOption("sementara");
    await expect(page.getByText("Status nilai Sementara tersimpan.")).toBeVisible();
    await betaStatus.selectOption("final");
    await expect(page.getByText("Status nilai Final tersimpan.")).toBeVisible();
    await capture(page, "nilai-1440");

    await page.reload({ waitUntil: "networkidle" });
    await expect(alphaStatus).toHaveValue("sementara");
    await expect(betaStatus).toHaveValue("final");

    const betaGrade = page.getByLabel(`Nilai angka untuk ${fixture.students.beta.name}`);
    await betaGrade.fill("88");
    await expect(page.getByTestId("grade-sheet-footer")).toContainText("1 perubahan siap disimpan");
    await page.getByRole("button", { name: "Simpan nilai" }).click();
    await expect(page.getByText("1 perubahan nilai berhasil disimpan.")).toBeVisible();
    await expect(betaStatus).toHaveValue("final");
    await expect(betaGrade).toBeEnabled();

    await page.setViewportSize({ width: 900, height: 1000 });
    await page.reload({ waitUntil: "networkidle" });
    await capture(page, "nilai-900");

    await page.setViewportSize({ width: 390, height: 900 });
    await page.reload({ waitUntil: "networkidle" });
    await capture(page, "nilai-390");

    await page.setViewportSize({ width: 1440, height: 1000 });
    await openClassTab(page, fixture.classId, "dosen");

    const scanHeading = page.getByRole("heading", { name: "Daftar Hadir Dosen Mengajar" });
    const totalsHeading = page.getByRole("heading", { name: "Jumlah kehadiran dosen" });

    await expect(scanHeading).toBeVisible();
    await expect(totalsHeading).toBeVisible();

    const scanBox = await scanHeading.boundingBox();
    const totalsBox = await totalsHeading.boundingBox();

    expect(scanBox && totalsBox && scanBox.y < totalsBox.y).toBe(true);
    await expect(page.getByText("Belum ada scan untuk kelas ini.")).toBeVisible();
    await expect(page.getByText("PJMK, Pengampu")).toBeVisible();
    await capture(page, "dosen-1440");

    const fileInput = page.getByLabel("Unggah scan daftar hadir");
    const uploadButton = page.getByRole("button", { name: "Unggah scan", exact: true });

    await fileInput.setInputFiles({
      name: "daftar-hadir-1.pdf",
      mimeType: "application/pdf",
      buffer: attendancePdfBuffer(),
    });
    await uploadButton.click();
    await expect(page.getByText("daftar-hadir-1.pdf")).toBeVisible();

    await fileInput.setInputFiles({
      name: "daftar-hadir-2.pdf",
      mimeType: "application/pdf",
      buffer: attendancePdfBuffer(),
    });
    await uploadButton.click();
    await expect(page.getByText("daftar-hadir-2.pdf")).toBeVisible();

    const historyRows = page
      .getByRole("table", { name: "Riwayat scan daftar hadir dosen" })
      .locator("tbody tr");

    await expect(historyRows.first()).toContainText("daftar-hadir-2.pdf");

    await fileInput.setInputFiles({
      name: "multipage.pdf",
      mimeType: "application/pdf",
      buffer: attendancePdfBuffer("Daftar Hadir Multipage", 3),
    });
    await uploadButton.click();
    await expect(page.getByText("multipage.pdf")).toBeVisible();
    await expect(historyRows.first()).toContainText("multipage.pdf");

    await fileInput.setInputFiles({
      name: "daftar-hadir.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("bukan scan"),
    });
    await uploadButton.click();
    await expect(page.getByText("Gunakan PDF, JPG, JPEG, atau PNG hingga 5 MB.")).toBeVisible();
    await capture(page, "dosen-upload-failure-1440");

    await page.getByRole("button", { name: "Pratinjau daftar-hadir-1.pdf" }).click();
    const dialog = page.getByRole("dialog", { name: "Pratinjau daftar-hadir-1.pdf" });

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Tutup pratinjau" })).toBeFocused();
    await expect(
      dialog.getByRole("img", { name: "Pratinjau PDF daftar-hadir-1.pdf, halaman 1" }),
    ).toBeVisible();
    await capture(page, "dosen-dialog-1440");
    await dialog.getByRole("button", { name: "Tutup", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Pratinjau daftar-hadir-1.pdf" })).toBeFocused();

    await page.context().addInitScript(() => {
      window.print = () => {
        document.documentElement.dataset.printCalled = "1";
      };
    });

    const popupPromise = page.waitForEvent("popup");

    await page.getByRole("button", { name: "Cetak multipage.pdf" }).click();

    const popup = await popupPromise;

    expect(popup.url()).toContain(`/kelas/${fixture.classId}/dosen/cetak/`);

    const printCalled = () =>
      popup.evaluate(() => document.documentElement?.dataset.printCalled ?? "").catch(() => "");

    await expect.poll(printCalled).toBe("1");

    if (browserName === "chromium") await assertThreePagePrintout(popup);

    await popup.close();

    const pjmkTotal = page.getByLabel(`Jumlah hadir ${attendance.pjmk.name}`);
    const pengampuTotal = page.getByLabel(`Jumlah hadir ${attendance.pengampu.name}`);

    await pjmkTotal.fill("0");
    await pengampuTotal.fill("17");
    await page.getByRole("button", { name: "Simpan jumlah hadir" }).click();
    await expect(page.getByText("Jumlah hadir tersimpan.")).toBeVisible();

    await pjmkTotal.fill("-1");
    await page.getByRole("button", { name: "Simpan jumlah hadir" }).click();
    await expect(page.getByText("Masukkan bilangan bulat mulai dari 0.")).toBeVisible();

    await pjmkTotal.fill("0");
    await page.getByRole("button", { name: "Simpan jumlah hadir" }).click();
    await expect(page.getByText("Jumlah hadir tersimpan.")).toBeVisible();

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText("daftar-hadir-1.pdf")).toBeVisible();
    await expect(page.getByText("daftar-hadir-2.pdf")).toBeVisible();
    await expect(historyRows.first()).toContainText("multipage.pdf");
    await expect(pjmkTotal).toHaveValue("0");
    await expect(pengampuTotal).toHaveValue("17");
    await capture(page, "dosen-1440-saved");

    const secondTab = await page.context().newPage();

    await secondTab.goto(`/kelas/${fixture.classId}/dosen`, { waitUntil: "networkidle" });

    const tabPjmkTotal = page.getByLabel(`Jumlah hadir ${attendance.pjmk.name}`);
    const tabPengampuTotal = secondTab.getByLabel(`Jumlah hadir ${attendance.pengampu.name}`);

    await tabPjmkTotal.fill("5");
    await page.getByRole("button", { name: "Simpan jumlah hadir" }).click();
    await expect(page.getByText("Jumlah hadir tersimpan.")).toBeVisible();

    await tabPengampuTotal.fill("9");
    await secondTab.getByRole("button", { name: "Simpan jumlah hadir" }).click();
    await expect(secondTab.getByText("Jumlah hadir tersimpan.")).toBeVisible();
    await secondTab.close();

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByLabel(`Jumlah hadir ${attendance.pjmk.name}`)).toHaveValue("5");
    await expect(page.getByLabel(`Jumlah hadir ${attendance.pengampu.name}`)).toHaveValue("9");

    await page.setViewportSize({ width: 390, height: 900 });
    await page.reload({ waitUntil: "networkidle" });

    const narrowInput = await fileInput.boundingBox();
    const narrowButton = await uploadButton.boundingBox();

    expect(
      narrowInput &&
        narrowButton &&
        narrowButton.y >= narrowInput.y - 2 &&
        narrowButton.y <= narrowInput.y + narrowInput.height,
    ).toBe(true);
    await capture(page, "dosen-390");

    await page.setViewportSize({ width: 900, height: 1000 });
    await page.reload({ waitUntil: "networkidle" });
    await capture(page, "dosen-900");

    await openClassTab(page, fixture.emptyClassId, "dosen");
    await expect(page.getByText("Belum ada scan untuk kelas ini.")).toBeVisible();
    await expect(page.getByText("Belum ada dosen pada kelas ini.")).toBeVisible();
  } finally {
    if (fixture && attendance) {
      await removeAttendanceLecturerFixture(
        config.DATABASE_URL,
        session.user.id,
        fixture.classId,
        attendance,
      );
    }

    if (fixture) {
      await cleanupClassGradesFixture(config.DATABASE_URL, session.user.id, fixture);
    }
  }
});
