import ExcelJS from "exceljs";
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

    expect(worksheet?.getRow(1).getCell(3).value).toBe("Pertemuan 1");
    expect(worksheet?.getRow(1).getCell(18).value).toBe("Pertemuan 16");
    expect(worksheet?.getRow(1).getCell(19).value).toBe("Rekapitulasi Kehadiran");
    expect(worksheet?.getRow(1).getCell(20).value).toBe("Tanda Tangan PJMK");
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
    const studentNameCell = worksheet?.getRow(2).getCell(2);

    expect(worksheet?.getRow(2).getCell(1).value).toBe("042111002");
    expect(studentNameCell?.value).toBe('=HYPERLINK("https://example.invalid")');
    expect(studentNameCell?.type).toBe(ExcelJS.ValueType.String);
    expect(worksheet?.getRow(3).getCell(2).value).toBe("Dosen Kedua");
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

  it("AC-OP-001.02 writes UTF-8 byte lengths and offsets for an accented course name", async () => {
    const { documents } = createServices(true, "Klinik Résumé");

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "pdf",
    );

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    const bytes = result.data.bytes;
    const pdf = new TextDecoder().decode(bytes);
    const encoder = new TextEncoder();
    const streamStart = pdf.indexOf("stream\n") + "stream\n".length;
    const streamEnd = pdf.indexOf("endstream", streamStart);
    const declaredStreamLength = Number(pdf.match(/<<\/Length (\d+)>>\nstream\n/)?.[1]);
    const actualStreamLength = encoder.encode(pdf.slice(streamStart, streamEnd)).byteLength;
    const crossReferenceOffset = Number(pdf.match(/startxref\n(\d+)\n%%EOF/)?.[1]);
    const crossReferenceStart = pdf.lastIndexOf("\nxref\n") + 1;
    const objectOffsets = [...pdf.slice(crossReferenceStart).matchAll(/^(\d{10}) 00000 n $/gm)];

    expect(declaredStreamLength).toBe(actualStreamLength);
    expect(
      new TextDecoder().decode(bytes.subarray(crossReferenceOffset, crossReferenceOffset + 5)),
    ).toBe("xref\n");
    expect(objectOffsets).toHaveLength(5);

    objectOffsets.forEach((match, index) => {
      const objectOffset = Number(match[1]);
      const objectHeader = `${index + 1} 0 obj\n`;

      expect(
        new TextDecoder().decode(
          bytes.subarray(objectOffset, objectOffset + encoder.encode(objectHeader).byteLength),
        ),
      ).toBe(objectHeader);
    });
  });
});
