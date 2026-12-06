import path from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { LiveOperationalDocumentsRepository } from "./document-renderer";
import {
  createDhunTestServices,
  dhunClassId as classId,
  secondStudentId,
} from "./dhun-test-fixtures";

const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;

describe("filled grade form PDF renderer", () => {
  it("AC-OP-003.07 AC-OP-004.01 renders an A4 portrait form with saved grades and template fields", async () => {
    const { documents } = await createDhunTestServices({
      repository: new LiveOperationalDocumentsRepository(),
    });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "filled-grade-form" },
      "pdf",
    );

    if (!result.ok) throw new Error(result.error.message);

    expect(result.data.contentType).toBe("application/pdf");
    expect(result.data.fileName).toBe("NILAI_S2-MIKG-2026_Metodologi-Penelitian_Ganjil-2026.pdf");

    const loadingTask = getDocument({ data: result.data.bytes, standardFontDataUrl });

    try {
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();

      const text = content.items
        .flatMap((item) => ("str" in item ? [item.str] : []))
        .join(" ")
        .replace(/\s+/g, " ");

      expect(pdf.numPages).toBe(1);
      expect(Math.round(viewport.width)).toBe(595);
      expect(Math.round(viewport.height)).toBe(842);
      expect(text).toContain("FORMULIR NILAI TERISI");
      expect(text).toContain("Nilai Angka (0–100)");
      expect(text).toContain("Nilai Huruf (A/B+/B/C+/C/D/E)");
      expect(text).toContain("Status Kelulusan / Catatan");
      expect(text).toContain("042111001 Sarah Amanda 0 E");
      expect(text).toContain("042111002 Bima Pratama — B+");
      expect(text).toContain("A >= 85");
      expect(text).toContain("Dosen PJMK,");
      expect(text).toContain("Dosen Pengampu,");
    } finally {
      await loadingTask.destroy();
    }
  });

  it("AC-OP-004.02 renders the latest committed grade in the next PDF export", async () => {
    const { grades, documents } = await createDhunTestServices({
      repository: new LiveOperationalDocumentsRepository(),
    });

    const saved = await grades.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 3,
      edits: [{ studentId: secondStudentId, revision: 1, method: "huruf", letterGrade: "C+" }],
    });

    expect(saved).toMatchObject({ ok: true, data: { savedCount: 1 } });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "filled-grade-form" },
      "pdf",
    );

    if (!result.ok) throw new Error(result.error.message);

    const loadingTask = getDocument({ data: result.data.bytes, standardFontDataUrl });

    try {
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const content = await page.getTextContent();

      const text = content.items
        .flatMap((item) => ("str" in item ? [item.str] : []))
        .join(" ")
        .replace(/\s+/g, " ");

      expect(text).toContain("042111002 Bima Pratama — C+");
    } finally {
      await loadingTask.destroy();
    }
  });

  it("AC-OP-004.01 repeats the table header and includes the full roster across PDF pages", async () => {
    const { documents } = await createDhunTestServices({
      extraStudentsCount: 35,
      repository: new LiveOperationalDocumentsRepository(),
    });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "filled-grade-form" },
      "pdf",
    );

    if (!result.ok) throw new Error(result.error.message);

    const loadingTask = getDocument({ data: result.data.bytes, standardFontDataUrl });

    try {
      const pdf = await loadingTask.promise;
      const continuationPage = await pdf.getPage(2);
      const content = await continuationPage.getTextContent();

      const text = content.items
        .flatMap((item) => ("str" in item ? [item.str] : []))
        .join(" ")
        .replace(/\s+/g, " ");

      expect(pdf.numPages).toBeGreaterThan(1);
      expect(text).toContain("Nama Mahasiswa");
      expect(text).toContain("042111038");
    } finally {
      await loadingTask.destroy();
    }
  });

  it("AC-OP-004.01 keeps every signature slot together with an 18-student roster", async () => {
    const { documents } = await createDhunTestServices({
      extraStudentsCount: 15,
      repository: new LiveOperationalDocumentsRepository(),
    });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "filled-grade-form" },
      "pdf",
    );

    if (!result.ok) throw new Error(result.error.message);

    const loadingTask = getDocument({ data: result.data.bytes, standardFontDataUrl });

    try {
      const pdf = await loadingTask.promise;

      const pages = await Promise.all(
        Array.from({ length: pdf.numPages }, async (_, index) => {
          const page = await pdf.getPage(index + 1);
          const content = await page.getTextContent();

          return content.items.flatMap((item) => ("str" in item ? [item] : []));
        }),
      );

      expect(pdf.numPages).toBeGreaterThan(1);

      for (const [role, name, nip] of [
        ["Dosen Pengampu,", "drg. Maya Putri, Sp.KG", "NIP: 19800002"],
        ["Dosen PJMK,", "drg. R. Aditya, Sp.KG", "NIP: 19800001"],
      ]) {
        const pageItems = pages.find(
          (items) =>
            items.some((item) => item.str === role) &&
            items.some((item) => item.str.includes(name)) &&
            items.some((item) => item.str === nip),
        );

        expect(pageItems, `${role} and its signer should stay on one page`).toBeDefined();

        const roleItem = pageItems?.find((item) => item.str === role);
        const nameItem = pageItems?.find((item) => item.str.includes(name));

        expect(roleItem).toBeDefined();
        expect(nameItem).toBeDefined();
        expect(
          Math.abs((roleItem?.transform[5] ?? 0) - (nameItem?.transform[5] ?? 0)),
        ).toBeGreaterThan(30);
      }
    } finally {
      await loadingTask.destroy();
    }
  });
});
