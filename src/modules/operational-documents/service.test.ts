import path from "node:path";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import {
  MemoryClassesRepository,
  classContextMock,
  classRecordMock,
  createClassesService,
} from "@/modules/classes";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  LiveOperationalDocumentsRepository,
  MemoryOperationalDocumentsRepository,
  createOperationalDocumentsService,
} from "./index";

const classId = classRecordMock.id;
const firstStudentId = "50000000-0000-4000-8000-000000000001";
const secondStudentId = "50000000-0000-4000-8000-000000000002";
const firstLecturerId = "40000000-0000-4000-8000-000000000001";
const secondLecturerId = "40000000-0000-4000-8000-000000000002";

const students = [
  { id: firstStudentId, nim: "042111001", name: "Sarah Amanda" },
  { id: secondStudentId, nim: "042111002", name: '=HYPERLINK("https://example.invalid")' },
];

const lecturers = [
  {
    id: firstLecturerId,
    nip: "19800001",
    name: "Dosen Pertama",
    department: "Konservasi",
    active: true,
  },
  {
    id: secondLecturerId,
    nip: "19800002",
    name: "Dosen Kedua",
    department: "Konservasi",
    active: true,
  },
];

function createServices(withRoster: boolean, courseName = classContextMock.course.name) {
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
      students,
      lecturers,
      rosterMemberships: withRoster ? [{ classId, studentId: firstStudentId, active: true }] : [],
    }),
  );

  const repository = new MemoryOperationalDocumentsRepository();

  return {
    classes,
    documents: createOperationalDocumentsService({ repository, classSnapshots: classes }),
  };
}

describe("operational documents service", () => {
  it("AC-OP-001.01 and AC-OP-001.03 projects current class identity and sixteen DHK meetings", async () => {
    const { documents } = createServices(true);

    const result = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "dhk",
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        kind: "dhk",
        meetingCount: 16,
        context: {
          id: classId,
          name: classRecordMock.name,
          course: { name: "Metodologi Penelitian" },
          semester: { term: "Ganjil", startYear: 2026 },
        },
        students: [{ studentId: firstStudentId, nim: "042111001", name: "Sarah Amanda" }],
      },
    });

    const download = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "xlsx",
    );

    expect(download.ok).toBe(true);

    if (!download.ok) return;

    const workbook = new ExcelJS.Workbook();
    const workbookBytes = new ArrayBuffer(download.data.bytes.byteLength);
    new Uint8Array(workbookBytes).set(download.data.bytes);
    await workbook.xlsx.load(workbookBytes);
    const worksheet = workbook.getWorksheet("DHK");

    if (!worksheet) throw new Error("DHK worksheet missing.");

    const headerRow = worksheet.getRow(8);
    const subHeaderRow = worksheet.getRow(9);

    expect(headerRow.getCell(1).value).toBe("No");
    expect(headerRow.getCell(2).value).toBe("NIM");
    expect(headerRow.getCell(3).value).toBe("Nama Mahasiswa");
    expect(headerRow.getCell(4).value).toBe("Pertemuan 1 s/d 16");
    expect(subHeaderRow.getCell(4).value).toBe(1);
    expect(subHeaderRow.getCell(19).value).toBe(16);
    expect(headerRow.getCell(20).value).toBe("Total Hadir");
    expect(headerRow.getCell(21).value).toBe("Persentase (%)");
  });

  it("AC-OP-001.04 and AC-KL-002.04 rereads roster and PJMK before exporting", async () => {
    const { classes, documents } = createServices(true);

    const firstDownload = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "xlsx",
    );

    expect(firstDownload.ok).toBe(true);

    const removed = await classes.removeStudent(scaffoldAdministrator, classId, firstStudentId);
    const added = await classes.addStudents(scaffoldAdministrator, classId, [secondStudentId]);
    const assigned = await classes.setPjmk(scaffoldAdministrator, classId, secondLecturerId);

    expect(removed.ok && added.ok && assigned.ok).toBe(true);

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "xlsx",
    );

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    const workbook = new ExcelJS.Workbook();
    const workbookBytes = new ArrayBuffer(result.data.bytes.byteLength);
    new Uint8Array(workbookBytes).set(result.data.bytes);
    await workbook.xlsx.load(workbookBytes);
    const worksheet = workbook.getWorksheet("DHK");
    const studentRow = worksheet?.getRow(10);
    const studentNameCell = studentRow?.getCell(3);

    expect(studentRow?.getCell(2).value).toBe("042111002");
    expect(studentNameCell?.value).toBe('=HYPERLINK("https://example.invalid")');
    expect(studentNameCell?.type).toBe(ExcelJS.ValueType.String);
    expect(worksheet?.getRow(6).getCell(1).value).toContain("Dosen Kedua");
    expect(result.data.fileName).toBe("DHK_S2-MIKG-2026_Metodologi-Penelitian_Ganjil-2026.xlsx");

    const model = await documents.getDocumentModel(scaffoldAdministrator, { classId, kind: "dhk" });

    expect(model).toMatchObject({
      ok: true,
      data: {
        context: { pjmk: { lecturer: { id: secondLecturerId, name: "Dosen Kedua" } } },
        students: [{ studentId: secondStudentId }],
      },
    });
  });

  it("AC-OP-001.05 returns EMPTY_ROSTER when the class has no active students", async () => {
    const { documents } = createServices(false);

    const result = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "dhk",
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." },
    });
  });

  it("AC-OP-001.02 preserves accents and unmatched parentheses in a DHK PDF title", async () => {
    const courseName = "Klinik Résumé (Lanjutan";
    const { documents } = createServices(true, courseName);

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "pdf",
    );

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;
    const loadingTask = getDocument({ data: result.data.bytes, standardFontDataUrl });

    try {
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const { items } = await page.getTextContent();
      const extractedText = items.map((item) => ("str" in item ? item.str : "")).join("");

      expect(extractedText).toContain(
        `Mata Kuliah: ${classContextMock.course.code} - ${courseName}`,
      );
    } finally {
      await loadingTask.destroy();
    }
  });

  it("AC-OP-001.02 renders DHK via the live repository and maps unimplemented filled-grade-form calls to INTERNAL_ERROR", async () => {
    const { classes } = createServices(true);

    const liveDocuments = createOperationalDocumentsService({
      repository: new LiveOperationalDocumentsRepository(),
      classSnapshots: classes,
    });

    const pdf = await liveDocuments.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "pdf",
    );

    const xlsx = await liveDocuments.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "xlsx",
    );

    const unimplemented = await liveDocuments.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "filled-grade-form",
    });

    expect(pdf.ok && xlsx.ok).toBe(true);
    expect(unimplemented).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR" },
    });
  });
});
