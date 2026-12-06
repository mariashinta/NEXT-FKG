import path from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  createDhunTestServices,
  dhunClassId as classId,
  firstPengampuId,
  firstStudentId,
  pjmkLecturerId,
  secondPengampuId,
  thirdStudentId,
} from "./dhun-test-fixtures";

const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;

type ExtractedPage = {
  width: number;
  height: number;
  text: string;
  items: Array<{ str: string; y: number }>;
};

async function readPdfPages(bytes: Uint8Array): Promise<ExtractedPage[]> {
  const loadingTask = getDocument({ data: bytes, standardFontDataUrl });

  try {
    const pdf = await loadingTask.promise;
    const pages: ExtractedPage[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();

      const items = content.items.flatMap((item) =>
        "str" in item && item.str.trim().length > 0
          ? [{ str: item.str, y: item.transform[5] ?? 0 }]
          : [],
      );

      pages.push({
        width: viewport.width,
        height: viewport.height,
        text: items.map((item) => item.str).join(" "),
        items,
      });
    }

    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

function assertContinuationHeaderAboveRows(page: ExtractedPage): void {
  const header = page.items.find((item) => item.str === "Nama Mahasiswa");
  const firstStudent = page.items.find((item) => item.str.startsWith("042111"));

  if (!header || !firstStudent) {
    throw new Error("Expected header and student rows on continuation page.");
  }

  expect(header.y).toBeGreaterThan(firstStudent.y);
}

describe("DHUN PDF renderer", () => {
  it("AC-OP-002.01 AC-OP-002.02 AC-KL-003.04 renders A4 portrait DHUN with examType, zero score, direct letter em-dash, berita acara, and PJMK/Pengampu signatures", async () => {
    const { documents } = await createDhunTestServices({ courseName: "Klinik Résumé (Lanjutan" });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhun", examType: "uts" },
      "pdf",
    );

    if (!result.ok) throw new Error(result.error.message);

    expect(result.data.contentType).toBe("application/pdf");
    expect(result.data.fileName).toBe(
      "DHUN-UTS_S2-MIKG-2026_Klinik-Resume-Lanjutan_Ganjil-2026.pdf",
    );

    const pages = await readPdfPages(result.data.bytes);
    expect(pages).toHaveLength(1);

    const [page] = pages;

    if (!page) throw new Error("Page 1 missing.");

    expect(Math.round(page.width)).toBe(595);
    expect(Math.round(page.height)).toBe(842);
    expect(page.height).toBeGreaterThan(page.width);

    expect(page.text).toContain("FAKULTAS KEDOKTERAN GIGI");
    expect(page.text).toContain("DAFTAR HADIR UJIAN DAN NILAI (DHUN)");
    expect(page.text).toContain("Ujian Tengah Semester (UTS)");
    expect(page.text).toContain("Semester: Ganjil 2026/2027");
    expect(page.text).toContain("Program Studi: Magister Ilmu Kedokteran Gigi");
    expect(page.text).toContain("Mata Kuliah: MIKG601 - Klinik Résumé (Lanjutan");
    expect(page.text).toContain("Nama Kelas & Angkatan: S2 - MIKG - 2026");
    expect(page.text).toContain("Tanda Tangan Mahasiswa (Ujian)");
    expect(page.text).toContain("Nilai Angka");
    expect(page.text).toContain("Nilai Huruf");
    expect(page.text).toContain("Catatan / Keterangan");
    expect(page.text).toContain("042111001 Sarah Amanda 0 E");
    expect(page.text).toContain("042111002 Bima Pratama — B+");
    expect(page.text).toContain("042111003 Citra Maharani — —");
    expect(page.text).toContain("Berita Acara Ujian");
    expect(page.text).toContain("Tanggal Ujian:");
    expect(page.text).toContain("Ruang Ujian:");
    expect(page.text).toContain("Jumlah Peserta Terdaftar: 3");
    expect(page.text).toContain("Jumlah Hadir:");
    expect(page.text).toContain("Jumlah Tidak Hadir:");
    expect(page.text).toContain("Dosen Pengampu / Penguji,");
    expect(page.text).toContain("Dosen PJMK,");
    expect(page.text).toContain("drg. R. Aditya, Sp.KG");
    expect(page.text).toContain("NIP: 19800001");
    expect(page.text).toContain("drg. Maya Putri, Sp.KG");
    expect(page.text).toContain("NIP: 19800002");
    expect(page.text).not.toContain("Daftar Dosen Penguji");
  });

  it("AC-OP-002.02 AC-OP-002.03 AC-KL-003.05 repeats headers on long rosters, handles unassigned slots, and reflects updated team and grades", async () => {
    const { classes, grades, documents } = await createDhunTestServices({
      withAssignments: false,
      extraStudentsCount: 35,
    });

    const initial = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhun", examType: "uas" },
      "pdf",
    );

    if (!initial.ok) throw new Error(initial.error.message);

    expect(initial.data.fileName).toBe(
      "DHUN-UAS_S2-MIKG-2026_Metodologi-Penelitian_Ganjil-2026.pdf",
    );

    const pages = await readPdfPages(initial.data.bytes);
    expect(pages.length).toBeGreaterThanOrEqual(2);

    const [page1, page2] = pages;

    if (!page1 || !page2) throw new Error("Expected at least two pages for 38 students.");

    expect(page1.text).toContain("Ujian Akhir Semester (UAS)");
    expect(page1.text).toContain("Dosen PJMK: Belum ditetapkan");
    expect(page1.text).toContain("Halaman 1 dari");
    expect(page2.text).toContain(`Halaman 2 dari ${pages.length}`);
    expect(page2.text).toContain("Nama Mahasiswa");
    assertContinuationHeaderAboveRows(page2);

    const allText = pages.map((item) => item.text).join("\n");
    expect(allText).toContain("042111038");
    expect(allText).toContain("( .................................................. )");
    expect(allText).toContain("NIP: ...............................................");

    await classes.setPjmk(scaffoldAdministrator, classId, pjmkLecturerId);
    await classes.addLecturers(scaffoldAdministrator, classId, [firstPengampuId, secondPengampuId]);
    await classes.removeStudent(scaffoldAdministrator, classId, firstStudentId);
    await grades.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 3,
      edits: [{ studentId: thirdStudentId, revision: null, method: "angka", numericGrade: 92 }],
    });

    const refreshed = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhun", examType: "uas" },
      "pdf",
    );

    if (!refreshed.ok) throw new Error(refreshed.error.message);

    const refreshedPages = await readPdfPages(refreshed.data.bytes);
    const refreshedText = refreshedPages.map((item) => item.text).join("\n");

    expect(refreshedText).not.toContain("042111001");
    expect(refreshedText).toContain("042111003 Citra Maharani 92 A");
    expect(refreshedText).toContain("Jumlah Peserta Terdaftar: 37");
    expect(refreshedText).toContain("drg. R. Aditya, Sp.KG");
    expect(refreshedText).toContain("drg. Maya Putri, Sp.KG");
    expect(refreshedText).toContain("drg. Hendra Wijaya, Sp.BM");
    expect(refreshedText).toContain("NIP: 19800003");
  });
});
