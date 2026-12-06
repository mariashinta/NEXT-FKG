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
const pjmkLecturerId = "40000000-0000-4000-8000-000000000001";
const pengampuLecturerId = "40000000-0000-4000-8000-000000000002";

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

function sheetRowsText(worksheet: ExcelJS.Worksheet): string[] {
  const lines: string[] = [];

  worksheet.eachRow((row) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];

    const joined = values
      .map((cell) => (cell === null || cell === undefined ? "" : String(cell).trim()))
      .filter((text) => text.length > 0)
      .join(" | ");

    if (joined.length > 0) lines.push(joined);
  });

  return lines;
}

function findRowByFirstCell(
  worksheet: ExcelJS.Worksheet,
  expected: string | number,
): ExcelJS.Row | undefined {
  let matched: ExcelJS.Row | undefined;

  worksheet.eachRow((row) => {
    if (!matched && row.getCell(1).value === expected) {
      matched = row;
    }
  });

  return matched;
}

describe("DHK XLSX renderer", () => {
  it("AC-OP-001.02 and AC-OP-001.03 renders official kop, 16 meetings, recap columns, text NIM, and PJMK signature", async () => {
    const { documents } = await createDhkService();

    const result = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "xlsx",
    );

    if (!result.ok) throw new Error(result.error.message);

    expect(result.data.contentType).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(result.data.fileName).toBe("DHK_S2-MIKG-2026_Metodologi-Penelitian_Ganjil-2026.xlsx");

    const workbook = new ExcelJS.Workbook();
    const buffer = new ArrayBuffer(result.data.bytes.byteLength);
    new Uint8Array(buffer).set(result.data.bytes);
    await workbook.xlsx.load(buffer);

    const worksheet = workbook.getWorksheet("DHK");

    if (!worksheet) throw new Error("DHK worksheet missing.");

    expect(worksheet.pageSetup.orientation).toBe("landscape");
    expect(worksheet.pageSetup.paperSize).toBe(9);
    expect(worksheet.pageSetup.printTitlesRow).toMatch(/^\d+:\d+$/);

    const text = sheetRowsText(worksheet).join("\n");
    expect(text).toContain("FAKULTAS KEDOKTERAN GIGI");
    expect(text).toContain("DAFTAR HADIR KULIAH (DHK)");
    expect(text).toContain("Semester: Ganjil 2026/2027");
    expect(text).toContain("Program Studi: Magister Ilmu Kedokteran Gigi");
    expect(text).toContain("Mata Kuliah: MIKG601 - Metodologi Penelitian");
    expect(text).toContain("Nama Kelas & Angkatan: S2 - MIKG - 2026");
    expect(text).toContain("drg. R. Aditya, Sp.KG");
    expect(text).toContain("drg. Maya Putri, Sp.KG");
    expect(text).toContain("NIP: 19800001");

    const headerRow = findRowByFirstCell(worksheet, "No");

    if (!headerRow) throw new Error("DHK table header row missing.");

    expect(headerRow.getCell(2).value).toBe("NIM");
    expect(headerRow.getCell(3).value).toBe("Nama Mahasiswa");
    expect(headerRow.getCell(4).value).toBe("Pertemuan 1 s/d 16");
    expect(headerRow.getCell(20).value).toBe("Total Hadir");
    expect(headerRow.getCell(21).value).toBe("Persentase (%)");

    const subHeaderRow = worksheet.getRow(headerRow.number + 1);
    expect(subHeaderRow.getCell(4).value).toBe(1);
    expect(subHeaderRow.getCell(19).value).toBe(16);

    const firstStudentRow = findRowByFirstCell(worksheet, 1);

    if (!firstStudentRow) throw new Error("First student row missing.");

    const nimCell = firstStudentRow.getCell(2);
    expect(nimCell.value).toBe("042111001");
    expect(nimCell.type).toBe(ExcelJS.ValueType.String);
    expect(nimCell.numFmt).toBe("@");
    expect(firstStudentRow.getCell(3).value).toBe("Sarah Amanda");

    const secondStudentRow = findRowByFirstCell(worksheet, 2);

    if (!secondStudentRow) throw new Error("Second student row missing.");

    const formulaNamedCell = secondStudentRow.getCell(3);
    expect(formulaNamedCell.value).toBe('=HYPERLINK("https://example.invalid")');
    expect(formulaNamedCell.type).toBe(ExcelJS.ValueType.String);

    expect(text).toContain("Tanggal Pelaksanaan");
    expect(text).toContain("Paraf Dosen Pengampu");
    expect(text).toContain("Mengetahui / Mengesahkan,");
  });

  it("AC-OP-001.03 and AC-OP-001.04 renders long rosters, unassigned PJMK, escaped header text, and re-exports class updates", async () => {
    const { classes, documents } = await createDhkService({
      withPjmk: false,
      extraStudentsCount: 40,
      courseName: "Bedah Mulut & Maksilofasial",
    });

    const initial = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhk" },
      "xlsx",
    );

    if (!initial.ok) throw new Error(initial.error.message);

    const workbook = new ExcelJS.Workbook();
    const initialBuffer = new ArrayBuffer(initial.data.bytes.byteLength);
    new Uint8Array(initialBuffer).set(initial.data.bytes);
    await workbook.xlsx.load(initialBuffer);

    const worksheet = workbook.getWorksheet("DHK");

    if (!worksheet) throw new Error("DHK worksheet missing.");

    expect(worksheet.pageSetup.printTitlesRow).toBe("8:9");
    expect(worksheet.headerFooter.oddHeader).toContain("Bedah Mulut && Maksilofasial");

    const initialText = sheetRowsText(worksheet).join("\n");
    expect(initialText).toContain("Dosen PJMK: Belum ditetapkan");
    expect(initialText).toContain("Pengampu: Belum ditetapkan");
    expect(initialText).toContain("( .................................................. )");
    expect(initialText).toContain("NIP: ...............................................");

    const lastStudentRow = findRowByFirstCell(worksheet, 42);
    expect(lastStudentRow?.getCell(2).value).toBe("042111042");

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
      "xlsx",
    );

    if (!refreshed.ok) throw new Error(refreshed.error.message);

    const refreshedWorkbook = new ExcelJS.Workbook();
    const refreshedBuffer = new ArrayBuffer(refreshed.data.bytes.byteLength);
    new Uint8Array(refreshedBuffer).set(refreshed.data.bytes);
    await refreshedWorkbook.xlsx.load(refreshedBuffer);

    const refreshedSheet = refreshedWorkbook.getWorksheet("DHK");

    if (!refreshedSheet) throw new Error("Refreshed DHK worksheet missing.");

    const refreshedText = sheetRowsText(refreshedSheet).join("\n");
    expect(refreshedText).toContain("Nama Kelas & Angkatan: S2 - MIKG - 2027");
    expect(refreshedText).toContain("drg. R. Aditya, Sp.KG");
    expect(refreshedText).toContain("NIP: 19800001");
    expect(refreshed.data.fileName).toBe(
      "DHK_S2-MIKG-2027_Bedah-Mulut-Maksilofasial_Ganjil-2026.xlsx",
    );
  });
});
