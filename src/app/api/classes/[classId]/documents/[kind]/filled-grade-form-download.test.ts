import path from "node:path";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { MemoryClassesRepository, classRecordMock, createClassesService } from "@/modules/classes";
import { MemoryGradesRepository, createGradesService } from "@/modules/grades";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  createOperationalDocumentsService,
  LiveOperationalDocumentsRepository,
} from "@/modules/operational-documents";
import { success } from "@/modules/shared";
import { createDocumentDownloadGetHandler } from "./download-handler";

const classId = classRecordMock.id;
const studentId = "50000000-0000-4000-8000-000000000001";
const secondStudentId = "50000000-0000-4000-8000-000000000002";
const standardFontDataUrl = `${path.resolve(process.cwd(), "node_modules/pdfjs-dist/standard_fonts")}${path.sep}`;

function createFilledGradeFormRoute(
  withRoster: boolean,
  withSavedGrades = true,
  authorized = true,
) {
  const students = [
    { id: studentId, nim: "042111998", name: "Mahasiswa roster terbaru" },
    { id: secondStudentId, nim: "042111999", name: "Mahasiswa huruf langsung" },
  ];

  const classes = createClassesService(
    new MemoryClassesRepository({
      classes: [classRecordMock],
      students,
      rosterMemberships: withRoster
        ? [
            { classId, studentId, active: true },
            { classId, studentId: secondStudentId, active: true },
          ]
        : [],
    }),
  );

  const grades = createGradesService(
    new MemoryGradesRepository({
      classes: [{ id: classId, rosterVersion: 1 }],
      roster: withRoster
        ? students.map((student) => ({
            classId,
            active: true,
            student: { studentId: student.id, nim: student.nim, name: student.name },
          }))
        : [],
      grades:
        withRoster && withSavedGrades
          ? [
              {
                classId,
                studentId,
                grade: { method: "angka", numericGrade: 0, letterGrade: "E", revision: 1 },
              },
              {
                classId,
                studentId: secondStudentId,
                grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 1 },
              },
            ]
          : [],
    }),
  );

  const liveService = createOperationalDocumentsService({
    repository: new LiveOperationalDocumentsRepository(),
    classSnapshots: classes,
    gradedSnapshots: {
      async getGradedDocumentSnapshot(actor, requestedClassId) {
        const classSnapshot = await classes.getClassDocumentSnapshot(actor, requestedClassId);

        if (!classSnapshot.ok) return classSnapshot;

        const gradeSheet = await grades.getGradeSheet(actor, requestedClassId);

        if (!gradeSheet.ok) return gradeSheet;

        return success({ context: classSnapshot.data.context, gradeSheet: gradeSheet.data });
      },
    },
  });

  const handler = createDocumentDownloadGetHandler({
    authorize: async () =>
      authorized
        ? { ok: true, administrator: scaffoldAdministrator }
        : {
            ok: false,
            response: Response.json(
              { error: { code: "UNAUTHENTICATED", message: "Sesi berakhir." } },
              { status: 401, headers: { "Cache-Control": "no-store" } },
            ),
          },
    service: liveService,
  });

  return { handler, grades };
}

function request(format: "pdf" | "xlsx") {
  return new Request(
    `http://localhost/api/classes/${classId}/documents/filled-grade-form?format=${format}`,
  );
}

function context() {
  return { params: Promise.resolve({ classId, kind: "filled-grade-form" }) };
}

describe("filled grade form download route", () => {
  it("SEC-01 refuses unauthenticated filled-grade-form downloads", async () => {
    const { handler } = createFilledGradeFormRoute(true, true, false);
    const response = await handler(request("pdf"), context());

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("AC-OP-003.07 AC-OP-004.01 AC-OP-004.02 serves current and updated grades in private XLSX and PDF exports", async () => {
    const { handler, grades } = createFilledGradeFormRoute(true);
    const xlsxResponse = await handler(request("xlsx"), context());

    expect(xlsxResponse.status).toBe(200);
    expect(xlsxResponse.headers.get("Content-Type")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(xlsxResponse.headers.get("Content-Disposition")).toContain("NILAI_S2-MIKG-2026");
    expect(xlsxResponse.headers.get("Cache-Control")).toBe("no-store");
    expect(xlsxResponse.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await xlsxResponse.arrayBuffer());
    const worksheet = workbook.getWorksheet("Nilai");

    expect(worksheet?.getRow(9).getCell(2).value).toBe("042111998");
    expect(worksheet?.getRow(9).getCell(4).value).toBe(0);
    expect(worksheet?.getRow(9).getCell(5).value).toBe("E");
    expect(worksheet?.getRow(10).getCell(2).value).toBe("042111999");
    expect(worksheet?.getRow(10).getCell(4).value).toBe("—");
    expect(worksheet?.getRow(10).getCell(5).value).toBe("B+");

    const saved = await grades.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 1,
      edits: [{ studentId, revision: 1, method: "angka", numericGrade: 90 }],
    });

    expect(saved).toMatchObject({ ok: true, data: { savedCount: 1 } });

    const pdfResponse = await handler(request("pdf"), context());

    expect(pdfResponse.status).toBe(200);
    expect(pdfResponse.headers.get("Content-Type")).toBe("application/pdf");
    expect(pdfResponse.headers.get("Cache-Control")).toBe("no-store");

    const loadingTask = getDocument({
      data: new Uint8Array(await pdfResponse.arrayBuffer()),
      standardFontDataUrl,
    });

    try {
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const content = await page.getTextContent();

      const text = content.items
        .flatMap((item) => ("str" in item ? [item.str] : []))
        .join(" ")
        .replace(/\s+/g, " ");

      expect(text).toContain("042111998 Mahasiswa roster terbaru 90 A");
      expect(text).toContain("042111999 Mahasiswa huruf langsung — B+");
    } finally {
      await loadingTask.destroy();
    }
  });

  it("AC-OP-004.01 returns NO_SAVED_GRADES for a roster without saved values", async () => {
    const { handler } = createFilledGradeFormRoute(true, false);
    const response = await handler(request("pdf"), context());

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "NO_SAVED_GRADES" } });
  });

  it("AC-OP-004.01 returns EMPTY_ROSTER when no active students exist", async () => {
    const { handler } = createFilledGradeFormRoute(false);
    const response = await handler(request("pdf"), context());

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "EMPTY_ROSTER" } });
  });
});
