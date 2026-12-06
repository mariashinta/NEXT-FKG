import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { MemoryClassesRepository, classRecordMock, createClassesService } from "@/modules/classes";
import { MemoryGradesRepository, createGradesService } from "@/modules/grades";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  createOperationalDocumentsService,
  LiveOperationalDocumentsRepository,
  MemoryOperationalDocumentsRepository,
} from "@/modules/operational-documents";
import { success } from "@/modules/shared";
import { createClassDocumentRouteGetHandler } from "./download-handler";

const classId = classRecordMock.id;
const studentId = "50000000-0000-4000-8000-000000000001";

function createFilledGradeFormRoute(withRoster: boolean, withSavedGrades = true) {
  const student = { id: studentId, nim: "042111998", name: "Mahasiswa roster terbaru" };

  const classes = createClassesService(
    new MemoryClassesRepository({
      classes: [classRecordMock],
      students: [student],
      rosterMemberships: withRoster ? [{ classId, studentId, active: true }] : [],
    }),
  );

  const grades = createGradesService(
    new MemoryGradesRepository({
      classes: [{ id: classId, rosterVersion: 1 }],
      roster: withRoster
        ? [{ classId, active: true, student: { studentId, nim: student.nim, name: student.name } }]
        : [],
      grades:
        withRoster && withSavedGrades
          ? [
              {
                classId,
                studentId,
                grade: { method: "angka", numericGrade: 0, letterGrade: "E", revision: 1 },
              },
            ]
          : [],
    }),
  );

  const scaffoldRepository = new MemoryOperationalDocumentsRepository();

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

  return createClassDocumentRouteGetHandler({
    isScaffoldEnvironment: () => false,
    authorize: async () => ({ ok: true, administrator: scaffoldAdministrator }),
    service: createOperationalDocumentsService({
      repository: scaffoldRepository,
      classSnapshots: scaffoldRepository,
    }),
    liveService,
  });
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
  it("AC-OP-003.07 AC-OP-004.01 serves the current saved values as a private XLSX", async () => {
    const handler = createFilledGradeFormRoute(true);
    const response = await handler(request("xlsx"), context());

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(response.headers.get("Content-Disposition")).toContain("NILAI_S2-MIKG-2026");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await response.arrayBuffer());
    const worksheet = workbook.getWorksheet("Nilai");

    expect(worksheet?.getRow(9).getCell(2).value).toBe("042111998");
    expect(worksheet?.getRow(9).getCell(4).value).toBe(0);
    expect(worksheet?.getRow(9).getCell(5).value).toBe("E");
  });

  it("AC-OP-004.01 returns NO_SAVED_GRADES for a roster without saved values", async () => {
    const handler = createFilledGradeFormRoute(true, false);
    const response = await handler(request("pdf"), context());

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "NO_SAVED_GRADES" } });
  });

  it("AC-OP-004.01 returns EMPTY_ROSTER when no active students exist", async () => {
    const handler = createFilledGradeFormRoute(false);
    const response = await handler(request("pdf"), context());

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: "EMPTY_ROSTER" } });
  });
});
