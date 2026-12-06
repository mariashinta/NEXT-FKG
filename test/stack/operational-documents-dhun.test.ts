import path from "node:path";
import { sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { PostgresOperationalDocumentsRepository } from "@/modules/operational-documents/server";
import type { Result } from "@/modules/shared";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { gradesDataService } from "@/server/grades";
import { operationalDocumentsService } from "@/server/operational-documents";
import {
  addClassSummaryRows,
  createClassesReadFixture,
  removeClassesReadFixture,
} from "./classes-read-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator | null = null;

const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function unwrap<T>(result: Result<T>, context: string): T {
  if (!result.ok) throw new Error(`${context}: ${result.error.message}`);

  return result.data;
}

async function readPdfText(bytes: Uint8Array): Promise<string> {
  const loadingTask = getDocument({ data: bytes, standardFontDataUrl });

  try {
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();

    return content.items
      .flatMap((item) => ("str" in item && item.str.trim().length > 0 ? [item.str] : []))
      .join(" ");
  } finally {
    await loadingTask.destroy();
  }
}

async function readXlsxText(bytes: Uint8Array): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet("DHUN");

  if (!worksheet) throw new Error("DHUN worksheet missing.");

  const lines: string[] = [];

  worksheet.eachRow((row) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];

    const text = values
      .map((cell) => (cell === null || cell === undefined ? "" : String(cell).trim()))
      .filter((value) => value.length > 0)
      .join(" | ");

    if (text.length > 0) lines.push(text);
  });

  return lines.join("\n");
}

async function cleanupGrades(actor: Administrator, classIds: string[]) {
  await withIdentityRlsContext(actor.id, async (transaction) => {
    for (const id of classIds) {
      await transaction.execute(sql`DELETE FROM academic.nilai WHERE kelas_id = ${id}`);
    }
  });
}

describe("DHUN operational documents PostgreSQL integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("SEC-04 denies graded document snapshot to an identity without an Administrator profile", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const created = unwrap(
        await classesDataService.createClass(actor, {
          semesterId: fixture.semesterId,
          programId: fixture.programId,
          courseId: fixture.courseId,
          cohortYear: 2026,
        }),
        "Class fixture creation",
      );

      fixture.classIds.push(created.id);

      const repository = new PostgresOperationalDocumentsRepository();
      const nonAdminId = "00000000-0000-4000-8000-000000000099";

      const denied = await repository.getGradedDocumentSnapshot(
        { ...actor, id: nonAdminId },
        created.id,
      );

      expect(denied).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    } finally {
      await removeClassesReadFixture(actor, fixture);
    }
  });

  it("AC-OP-002.02 AC-OP-002.03 AC-OP-002.04 AC-KL-003.05 exports real single-snapshot DHUN PDF and XLSX and reflects mutations", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const created = unwrap(
        await classesDataService.createClass(actor, {
          semesterId: fixture.semesterId,
          programId: fixture.programId,
          courseId: fixture.courseId,
          cohortYear: 2026,
        }),
        "Class fixture creation",
      );

      const classId = created.id;
      fixture.classIds.push(classId);

      const emptyExport = await operationalDocumentsService.renderDownload(
        actor,
        { classId, kind: "dhun", examType: "uts" },
        "pdf",
      );

      expect(emptyExport).toMatchObject({ ok: false, error: { code: "EMPTY_ROSTER" } });

      await addClassSummaryRows(actor, fixture, classId);

      const [firstStudentId, secondStudentId, thirdStudentId] = fixture.studentIds;
      const thirdLecturerId = fixture.lecturerIds[2];

      if (!firstStudentId || !secondStudentId || !thirdStudentId || !thirdLecturerId) {
        throw new Error("Fixture IDs must be available.");
      }

      const initialSheet = unwrap(
        await gradesDataService.getGradeSheet(actor, classId),
        "Initial grade sheet",
      );

      unwrap(
        await gradesDataService.saveGradeEdits(actor, classId, {
          rosterVersion: initialSheet.rosterVersion,
          edits: [
            { studentId: firstStudentId, revision: null, method: "angka", numericGrade: 0 },
            { studentId: secondStudentId, revision: null, method: "huruf", letterGrade: "B+" },
          ],
        }),
        "Save initial grades",
      );

      const initialPdf = unwrap(
        await operationalDocumentsService.renderDownload(
          actor,
          { classId, kind: "dhun", examType: "uts" },
          "pdf",
        ),
        "Initial DHUN PDF",
      );

      const initialXlsx = unwrap(
        await operationalDocumentsService.renderDownload(
          actor,
          { classId, kind: "dhun", examType: "uts" },
          "xlsx",
        ),
        "Initial DHUN XLSX",
      );

      const initialPdfText = await readPdfText(initialPdf.bytes);
      const initialXlsxText = await readXlsxText(initialXlsx.bytes);

      expect(initialPdfText).toContain("Ujian Tengah Semester (UTS)");
      expect(initialPdfText).toContain("Mahasiswa Aktif A Uji 0 E");
      expect(initialPdfText).toContain("Mahasiswa Aktif B Uji — B+");
      expect(initialPdfText).toContain("Dosen PJMK Uji");
      expect(initialPdfText).toContain("Dosen Pengampu A Uji");
      expect(initialPdfText).toContain("Dosen Pengampu B Uji");
      expect(initialXlsxText).toContain("Mahasiswa Aktif A Uji | 0 | E");
      expect(initialXlsxText).toContain("Mahasiswa Aktif B Uji | — | B+");

      const initialContext = unwrap(
        await classesDataService.getClassContext(actor, classId),
        "Initial class context",
      );

      const firstPengampuAssignment = initialContext.lecturers[0]?.assignmentId;

      if (!firstPengampuAssignment) throw new Error("Expected initial Pengampu assignment.");

      unwrap(
        await classesDataService.removeStudent(actor, classId, firstStudentId),
        "Remove student",
      );
      unwrap(await classesDataService.addStudents(actor, classId, [thirdStudentId]), "Add student");
      unwrap(await classesDataService.setPjmk(actor, classId, thirdLecturerId), "Reassign PJMK");
      unwrap(
        await classesDataService.removeAssignment(actor, classId, firstPengampuAssignment),
        "Remove Pengampu",
      );

      const updatedSheet = unwrap(
        await gradesDataService.getGradeSheet(actor, classId),
        "Updated grade sheet",
      );

      unwrap(
        await gradesDataService.saveGradeEdits(actor, classId, {
          rosterVersion: updatedSheet.rosterVersion,
          edits: [
            { studentId: thirdStudentId, revision: null, method: "angka", numericGrade: 91.5 },
          ],
        }),
        "Save updated grade",
      );

      const updatedPdf = unwrap(
        await operationalDocumentsService.renderDownload(
          actor,
          { classId, kind: "dhun", examType: "uas" },
          "pdf",
        ),
        "Updated DHUN PDF",
      );

      const updatedXlsx = unwrap(
        await operationalDocumentsService.renderDownload(
          actor,
          { classId, kind: "dhun", examType: "uas" },
          "xlsx",
        ),
        "Updated DHUN XLSX",
      );

      const updatedPdfText = await readPdfText(updatedPdf.bytes);
      const updatedXlsxText = await readXlsxText(updatedXlsx.bytes);

      expect(updatedPdfText).toContain("Ujian Akhir Semester (UAS)");
      expect(updatedPdfText).not.toContain("Mahasiswa Aktif A Uji");
      expect(updatedPdfText).not.toContain("Dosen Pengampu A Uji");
      expect(updatedPdfText).toContain("Mahasiswa Nonaktif Uji 91.5 A");
      expect(updatedPdfText).toContain("Dosen Pengampu B Uji");

      expect(updatedXlsxText).not.toContain("Mahasiswa Aktif A Uji");
      expect(updatedXlsxText).not.toContain("Dosen Pengampu A Uji");
      expect(updatedXlsxText).toContain("Mahasiswa Nonaktif Uji | 91.5 | A");
    } finally {
      await cleanupGrades(actor, fixture.classIds);
      await removeClassesReadFixture(actor, fixture);
    }
  });
});
