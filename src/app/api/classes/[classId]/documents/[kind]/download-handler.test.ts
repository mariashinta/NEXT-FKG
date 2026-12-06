import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { MemoryClassesRepository, classRecordMock, createClassesService } from "@/modules/classes";
import { MemoryGradesRepository, createGradesService } from "@/modules/grades";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  createOperationalDocumentsService,
  MemoryOperationalDocumentsRepository,
} from "@/modules/operational-documents";
import { success } from "@/modules/shared";
import {
  createClassDocumentRouteGetHandler,
  createDocumentDownloadGetHandler,
} from "./download-handler";

const classId = classRecordMock.id;
const studentId = "50000000-0000-4000-8000-000000000001";

function createHandler(withRoster: boolean) {
  const classes = createClassesService(
    new MemoryClassesRepository({
      classes: [classRecordMock],
      students: [{ id: studentId, nim: "042111001", name: "Sarah Amanda" }],
      rosterMemberships: withRoster ? [{ classId, studentId, active: true }] : [],
    }),
  );

  const repository = new MemoryOperationalDocumentsRepository();
  const service = createOperationalDocumentsService({ repository, classSnapshots: classes });

  return createDocumentDownloadGetHandler({
    authorize: async () => ({ ok: true, administrator: scaffoldAdministrator }),
    service,
  });
}

function createRoute(withRoster: boolean, isScaffoldEnvironment = true) {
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
      grades: [
        {
          classId,
          studentId,
          grade: { method: "angka", numericGrade: 0, letterGrade: "E", revision: 1 },
        },
      ],
    }),
  );

  const repository = new MemoryOperationalDocumentsRepository();
  const service = createOperationalDocumentsService({ repository, classSnapshots: repository });

  const liveService = createOperationalDocumentsService({
    repository,
    classSnapshots: classes,
    gradedSnapshots: {
      async getGradedDocumentSnapshot(actor, requestedClassId) {
        const classSnapshot = await classes.getClassDocumentSnapshot(actor, requestedClassId);

        if (!classSnapshot.ok) return classSnapshot;

        const sheet = await grades.getGradeSheet(actor, requestedClassId);

        if (!sheet.ok) return sheet;

        return success({ context: classSnapshot.data.context, gradeSheet: sheet.data });
      },
    },
  });

  let authorizationCount = 0;

  const handler = createClassDocumentRouteGetHandler({
    isScaffoldEnvironment: () => isScaffoldEnvironment,
    authorize: async () => {
      authorizationCount += 1;

      return { ok: true, administrator: scaffoldAdministrator };
    },
    service,
    liveService,
  });

  return { handler, authorizationCount: () => authorizationCount };
}

describe("operational document download handler", () => {
  it("AC-OP-001.02 serves the requested roster at the authenticated route", async () => {
    const { handler, authorizationCount } = createRoute(true);

    const response = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=xlsx`),
      { params: Promise.resolve({ classId, kind: "dhk" }) },
    );

    expect(response.status).toBe(200);
    expect(authorizationCount()).toBe(1);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await response.arrayBuffer());
    const worksheet = workbook.getWorksheet("DHK");

    expect(worksheet?.getRow(10).getCell(2).value).toBe("042111998");
    expect(worksheet?.getRow(10).getCell(3).value).toBe("Mahasiswa roster terbaru");

    const emptyRoute = createRoute(false).handler;

    const emptyResponse = await emptyRoute(
      new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=xlsx`),
      { params: Promise.resolve({ classId, kind: "dhk" }) },
    );

    expect(emptyResponse.status).toBe(422);
    expect(await emptyResponse.json()).toMatchObject({
      error: { code: "EMPTY_ROSTER" },
    });

    const missingClassId = "50000000-0000-4000-8000-000000000099";

    const missingResponse = await handler(
      new Request(`http://localhost/api/classes/${missingClassId}/documents/dhk?format=xlsx`),
      { params: Promise.resolve({ classId: missingClassId, kind: "dhk" }) },
    );

    expect(missingResponse.status).toBe(404);
    expect(await missingResponse.json()).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("AC-OP-001.02 validates format and returns a private attachment", async () => {
    const handler = createHandler(true);
    const context = { params: Promise.resolve({ classId, kind: "dhk" }) };

    const response = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=xlsx`),
      context,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(response.headers.get("Content-Disposition")).toContain("attachment;");
    expect(response.headers.get("Content-Disposition")).toContain("DHK_S2-MIKG-2026");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const pdfResponse = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=pdf`),
      context,
    );

    expect(pdfResponse.status).toBe(200);
    expect(pdfResponse.headers.get("Content-Type")).toBe("application/pdf");
    expect(pdfResponse.headers.get("Content-Disposition")).toContain(".pdf");

    const invalidFormat = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=csv`),
      context,
    );

    expect(invalidFormat.status).toBe(400);
    expect(await invalidFormat.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("AC-OP-001.05 returns EMPTY_ROSTER for a class without active students", async () => {
    const handler = createHandler(false);

    const response = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=pdf`),
      { params: Promise.resolve({ classId, kind: "dhk" }) },
    );

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." },
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("AC-OP-001.02 AC-OP-002.01 serves DHK and DHUN outside scaffold mode while keeping filled-grade-form hidden", async () => {
    const { handler } = createRoute(true, false);

    const dhkResponse = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=pdf`),
      { params: Promise.resolve({ classId, kind: "dhk" }) },
    );

    expect(dhkResponse.status).toBe(200);
    expect(dhkResponse.headers.get("Content-Type")).toBe("application/pdf");

    const pdfPrefix = new TextDecoder().decode(
      new Uint8Array(await dhkResponse.arrayBuffer()).slice(0, 5),
    );

    expect(pdfPrefix).toBe("%PDF-");

    const dhunResponse = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhun?examType=uts&format=pdf`),
      { params: Promise.resolve({ classId, kind: "dhun" }) },
    );

    expect(dhunResponse.status).toBe(200);
    expect(dhunResponse.headers.get("Content-Type")).toBe("application/pdf");
    expect(dhunResponse.headers.get("Content-Disposition")).toContain("DHUN-UTS_");
    expect(dhunResponse.headers.get("Cache-Control")).toBe("no-store");
    expect(dhunResponse.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const dhunXlsxResponse = await handler(
      new Request(
        `http://localhost/api/classes/${classId}/documents/dhun?examType=uas&format=xlsx`,
      ),
      { params: Promise.resolve({ classId, kind: "dhun" }) },
    );

    expect(dhunXlsxResponse.status).toBe(200);
    expect(dhunXlsxResponse.headers.get("Content-Disposition")).toContain("DHUN-UAS_");

    const dhunWorkbook = new ExcelJS.Workbook();
    await dhunWorkbook.xlsx.load(await dhunXlsxResponse.arrayBuffer());
    const dhunSheet = dhunWorkbook.getWorksheet("DHUN");

    expect(dhunSheet?.getRow(10).getCell(2).value).toBe("042111998");
    expect(dhunSheet?.getRow(10).getCell(5).value).toBe(0);
    expect(dhunSheet?.getRow(10).getCell(6).value).toBe("E");

    const emptyDhunHandler = createRoute(false, false).handler;

    const emptyDhunResponse = await emptyDhunHandler(
      new Request(`http://localhost/api/classes/${classId}/documents/dhun?examType=uts&format=pdf`),
      { params: Promise.resolve({ classId, kind: "dhun" }) },
    );

    expect(emptyDhunResponse.status).toBe(422);
    expect(await emptyDhunResponse.json()).toMatchObject({
      error: { code: "EMPTY_ROSTER" },
    });

    const invalidExamResponse = await handler(
      new Request(
        `http://localhost/api/classes/${classId}/documents/dhun?examType=quiz&format=pdf`,
      ),
      { params: Promise.resolve({ classId, kind: "dhun" }) },
    );

    expect(invalidExamResponse.status).toBe(400);
    expect(await invalidExamResponse.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });

    const gradeFormResponse = await handler(
      new Request(`http://localhost/api/classes/${classId}/documents/filled-grade-form?format=pdf`),
      { params: Promise.resolve({ classId, kind: "filled-grade-form" }) },
    );

    expect(gradeFormResponse.status).toBe(404);
    expect(gradeFormResponse.headers.get("Cache-Control")).toBe("no-store");
  });
});
