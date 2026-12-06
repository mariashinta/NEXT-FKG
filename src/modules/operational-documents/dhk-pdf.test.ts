import path from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import {
  MemoryClassesRepository,
  classContextMock,
  classRecordMock,
  createClassesService,
} from "@/modules/classes";
import { scaffoldAdministrator } from "@/modules/identity";
import { MemoryOperationalDocumentsRepository } from "./memory-repository";
import { createOperationalDocumentsService } from "./service";

const classId = classRecordMock.id;
const firstStudentId = "50000000-0000-4000-8000-000000000001";
const secondStudentId = "50000000-0000-4000-8000-000000000002";
const pjmkLecturerId = "40000000-0000-4000-8000-000000000001";
const pengampuLecturerId = "40000000-0000-4000-8000-000000000002";

const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;

const students = [
  { id: firstStudentId, nim: "042111001", name: "Sarah Amanda" },
  { id: secondStudentId, nim: "042111002", name: '=HYPERLINK("https://example.invalid")' },
];

const lecturers = [
  {
    id: pjmkLecturerId,
    nip: "19800001",
    name: "drg. R. Aditya, Sp.KG",
    department: "Konservasi",
    active: true,
  },
  {
    id: pengampuLecturerId,
    nip: "19800002",
    name: "drg. Maya Putri, Sp.KG",
    department: "Konservasi",
    active: true,
  },
];

async function createDhkService(options?: {
  withPjmk?: boolean;
  extraStudentsCount?: number;
  courseName?: string;
}) {
  const withPjmk = options?.withPjmk ?? true;
  const extraCount = options?.extraStudentsCount ?? 0;
  const courseName = options?.courseName ?? classContextMock.course.name;

  const extraStudents = Array.from({ length: extraCount }, (_, index) => {
    const number = index + 3;
    const suffix = String(number).padStart(3, "0");

    return {
      id: `50000000-0000-4000-8000-000000000${suffix}`,
      nim: `042111${suffix}`,
      name: `Mahasiswa Uji Panjang Nama Lengkap ke-${number} Fakultas Kedokteran Gigi`,
    };
  });

  const allStudents = [...students, ...extraStudents];

  const classes = createClassesService(
    new MemoryClassesRepository({
      courses: [
        {
          id: classRecordMock.courseId,
          programId: classRecordMock.programId,
          code: classContextMock.course.code,
          name: courseName,
        },
      ],
      classes: [classRecordMock],
      students: allStudents,
      lecturers,
      rosterMemberships: allStudents.map((student) => ({
        classId,
        studentId: student.id,
        active: true,
      })),
    }),
  );

  if (withPjmk) {
    const pjmkResult = await classes.setPjmk(scaffoldAdministrator, classId, pjmkLecturerId);

    const pengampuResult = await classes.addLecturers(scaffoldAdministrator, classId, [
      pengampuLecturerId,
    ]);

    if (!pjmkResult.ok || !pengampuResult.ok) {
      throw new Error("Class lecturer fixture assignment failed.");
    }
  }

  const repository = new MemoryOperationalDocumentsRepository();

  return {
    classes,
    documents: createOperationalDocumentsService({ repository, classSnapshots: classes }),
  };
}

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
        "str" in item ? [{ str: item.str, y: item.transform[5] ?? 0 }] : [],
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

describe("DHK PDF renderer", () => {
  it("AC-OP-001.02 and AC-OP-001.03 renders A4 landscape DHK with kop, 16 meetings, recap columns, and PJMK signature", async () => {
    const courseName = "Klinik Résumé (Lanjutan";
    const { documents } = await createDhkService({ courseName });

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "pdf",
    );

    if (!result.ok) throw new Error(result.error.message);

    expect(result.data.contentType).toBe("application/pdf");
    expect(result.data.fileName).toBe("DHK_S2-MIKG-2026_Klinik-Resume-Lanjutan_Ganjil-2026.pdf");

    const pages = await readPdfPages(result.data.bytes);
    expect(pages).toHaveLength(1);

    const [page] = pages;

    if (!page) throw new Error("Page 1 missing.");

    expect(Math.round(page.width)).toBe(842);
    expect(Math.round(page.height)).toBe(595);
    expect(page.width).toBeGreaterThan(page.height);

    expect(page.text).toContain("FAKULTAS KEDOKTERAN GIGI");
    expect(page.text).toContain("DAFTAR HADIR KULIAH (DHK)");
    expect(page.text).toContain("Semester: Ganjil 2026/2027");
    expect(page.text).toContain("Program Studi: Magister Ilmu Kedokteran Gigi");
    expect(page.text).toContain(`Mata Kuliah: MIKG601 - ${courseName}`);
    expect(page.text).toContain("Nama Kelas & Angkatan: S2 - MIKG - 2026");
    expect(page.text).toContain("drg. R. Aditya, Sp.KG");
    expect(page.text).toContain("drg. Maya Putri, Sp.KG");
    expect(page.text).toContain("Pertemuan 1 s/d 16");
    expect(page.text).toContain("Total Hadir");
    expect(page.text).toContain("Persentase (%)");
    expect(page.text).toContain("042111001");
    expect(page.text).toContain("Sarah Amanda");
    expect(page.text).toContain("042111002");
    expect(page.text).toContain("Tanggal Pelaksanaan");
    expect(page.text).toContain("Paraf Dosen Pengampu");
    expect(page.text).toContain("Mengetahui / Mengesahkan,");
    expect(page.text).toContain("NIP: 19800001");
  });

  it("AC-OP-001.03 and AC-OP-001.04 repeats continuation headers on long rosters, handles unassigned PJMK, and reflects updates", async () => {
    const { classes, documents } = await createDhkService({
      withPjmk: false,
      extraStudentsCount: 40,
    });

    const initial = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "pdf",
    );

    if (!initial.ok) throw new Error(initial.error.message);

    const pages = await readPdfPages(initial.data.bytes);
    expect(pages.length).toBeGreaterThanOrEqual(2);

    const [page1, page2] = pages;

    if (!page1 || !page2) throw new Error("Expected at least two pages for 42 students.");

    expect(page1.text).toContain("Dosen PJMK: Belum ditetapkan");
    expect(page1.text).toContain("Halaman 1 dari");
    expect(page2.text).toContain(`Halaman 2 dari ${pages.length}`);
    expect(page2.text).toContain("DAFTAR HADIR KULIAH (DHK)");
    expect(page2.text).toContain("Nama Mahasiswa");
    expect(page2.text).toContain("Pertemuan 1 s/d 16");
    expect(page2.text).toContain("Total Hadir");
    expect(page2.text).toContain("Persentase");

    const allPagesText = pages.map((page) => page.text).join("\n");
    expect(allPagesText).toContain("042111001");
    expect(allPagesText).toContain("042111042");
    expect(allPagesText).toContain("( .................................................. )");
    expect(allPagesText).toContain("NIP: ...............................................");
    assertContinuationHeaderAboveRows(page2);

    const updatedClass = await classes.updateClassInfo(scaffoldAdministrator, classId, {
      cohortYear: 2027,
    });

    const assignedPjmk = await classes.setPjmk(scaffoldAdministrator, classId, pjmkLecturerId);

    if (!updatedClass.ok || !assignedPjmk.ok) {
      throw new Error("Class update fixture failed.");
    }

    const refreshed = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "pdf",
    );

    if (!refreshed.ok) throw new Error(refreshed.error.message);

    const refreshedPages = await readPdfPages(refreshed.data.bytes);
    const refreshedText = refreshedPages.map((page) => page.text).join("\n");

    expect(refreshedText).toContain("Nama Kelas & Angkatan: S2 - MIKG - 2027");
    expect(refreshedText).toContain("drg. R. Aditya, Sp.KG");
    expect(refreshedText).toContain("NIP: 19800001");
    expect(refreshed.data.fileName).toBe("DHK_S2-MIKG-2027_Metodologi-Penelitian_Ganjil-2026.pdf");
  });
});
