import path from "node:path";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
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

async function readPdfText(bytes: Uint8Array): Promise<string> {
  const loadingTask = getDocument({ data: bytes, standardFontDataUrl });

  try {
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();

    return content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
  } finally {
    await loadingTask.destroy();
  }
}

async function readXlsxText(bytes: Uint8Array): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet("DHK");

  if (!worksheet) throw new Error("DHK worksheet missing.");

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

describe("DHK operational documents PostgreSQL integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-OP-001.03 and AC-OP-001.04 exports real PostgreSQL snapshot DHK PDF and XLSX and reflects updates", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const created = await classesDataService.createClass(actor, {
        semesterId: fixture.semesterId,
        programId: fixture.programId,
        courseId: fixture.courseId,
        cohortYear: 2026,
      });

      if (!created.ok) throw new Error("Class fixture creation failed.");

      fixture.classIds.push(created.data.id);

      const emptyExport = await operationalDocumentsService.renderDownload(
        actor,
        { classId: created.data.id, kind: "dhk" },
        "pdf",
      );

      expect(emptyExport).toMatchObject({ ok: false, error: { code: "EMPTY_ROSTER" } });

      await addClassSummaryRows(actor, fixture, created.data.id);

      const initialPdf = await operationalDocumentsService.renderDownload(
        actor,
        { classId: created.data.id, kind: "dhk" },
        "pdf",
      );

      const initialXlsx = await operationalDocumentsService.renderDownload(
        actor,
        { classId: created.data.id, kind: "dhk" },
        "xlsx",
      );

      if (!initialPdf.ok || !initialXlsx.ok) throw new Error("Initial DHK export failed.");

      expect(await readPdfText(initialPdf.data.bytes)).toContain("Mahasiswa Aktif A Uji");
      expect(await readXlsxText(initialXlsx.data.bytes)).toContain("Dosen PJMK Uji");

      const [firstStudentId] = fixture.studentIds;
      const thirdLecturerId = fixture.lecturerIds[2];

      if (!firstStudentId || !thirdLecturerId) {
        throw new Error("Fixture IDs must be available.");
      }

      const removed = await classesDataService.removeStudent(
        actor,
        created.data.id,
        firstStudentId,
      );

      const reassigned = await classesDataService.setPjmk(actor, created.data.id, thirdLecturerId);

      if (!removed.ok || !reassigned.ok) throw new Error("Class mutation failed.");

      const updatedPdf = await operationalDocumentsService.renderDownload(
        actor,
        { classId: created.data.id, kind: "dhk" },
        "pdf",
      );

      const updatedXlsx = await operationalDocumentsService.renderDownload(
        actor,
        { classId: created.data.id, kind: "dhk" },
        "xlsx",
      );

      if (!updatedPdf.ok || !updatedXlsx.ok) throw new Error("Updated DHK export failed.");

      const updatedPdfText = await readPdfText(updatedPdf.data.bytes);
      const updatedXlsxText = await readXlsxText(updatedXlsx.data.bytes);

      expect(updatedPdfText).not.toContain("Mahasiswa Aktif A Uji");
      expect(updatedPdfText).toContain("Mahasiswa Aktif B Uji");
      expect(updatedPdfText).toContain("Dosen Pengampu B Uji");
      expect(updatedXlsxText).not.toContain("Mahasiswa Aktif A Uji");
      expect(updatedXlsxText).toContain("Dosen Pengampu B Uji");
    } finally {
      await removeClassesReadFixture(actor, fixture);
    }
  });
});
