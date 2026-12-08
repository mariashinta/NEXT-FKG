import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createArchiveSummaryService,
  createArchiveUploadService,
  type ArchiveSummaryRow,
  type ArchiveSummaryService,
} from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { closeDatabase } from "@/server/db/database";
import { uploadCompletedArchiveFixture } from "./archive-remove-fixtures";
import { closeArchiveSummaryFixtures, withArchiveSummaryFixture } from "./archive-summary-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfV1 = new TextEncoder().encode("%PDF-1.7 stack summary v1");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 stack summary v2");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x44]);

async function readSummaryRows(
  service: ArchiveSummaryService,
  scope: { semesterId?: string; programId?: string },
): Promise<ArchiveSummaryRow[]> {
  const result = await service.listArchiveSummary(administrator, scope);

  if (!result.ok) {
    throw new Error(`Expected summary result, got ${result.error.code}.`);
  }

  return result.data;
}

function requireRow(rows: ArchiveSummaryRow[], classId: string): ArchiveSummaryRow {
  const row = rows.find((item) => item.classId === classId);

  if (!row) {
    throw new Error(`Expected summary row for class ${classId}.`);
  }

  return row;
}

describe("archive summary and completeness PostgreSQL integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveSummaryFixtures();
  });

  it("AC-AR-002.03 AC-AR-003.01 AC-AR-003.02 AC-AR-003.03 AC-AR-005.01 AC-AR-005.02 AC-AR-005.05 SEC-04 enforces RLS, orders summary rows, and filters summary and completeness across scopes", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const summaryService = createArchiveSummaryService(repository);
    const uploadService = createArchiveUploadService(repository);

    await withArchiveSummaryFixture(administrator, store, async (fixture, keys) => {
      const allInitial = await readSummaryRows(summaryService, {});

      const fixtureIds = new Set([
        fixture.ppdgsCurrentClassId,
        fixture.tieLowClassId,
        fixture.tieHighClassId,
        fixture.s2InactiveGenapClassId,
        fixture.ppdgsOlderClassId,
      ]);

      expect(
        allInitial.flatMap((row) => (fixtureIds.has(row.classId) ? [row.classId] : [])),
      ).toEqual([
        fixture.ppdgsCurrentClassId,
        fixture.tieLowClassId,
        fixture.tieHighClassId,
        fixture.s2InactiveGenapClassId,
        fixture.ppdgsOlderClassId,
      ]);

      expect(requireRow(allInitial, fixture.ppdgsCurrentClassId)).toMatchObject({
        className: "PPDGS - KONS - 9971",
        semester: { id: fixture.semesterCurrentGanjilId, startYear: 9971, term: "Ganjil" },
        program: { id: fixture.programPpdgsId, level: "PPDGS" },
        course: { id: fixture.coursePpdgsId },
        dhk: "menunggu",
        dhun: "menunggu",
        completedKinds: 0,
        lastChangedAt: null,
      });

      await expect(
        summaryService.listArchiveSummary({ ...administrator, id: randomUUID() }, {}),
      ).resolves.toEqual({ ok: true, data: [] });
      await expect(
        summaryService.getCompleteness({ ...administrator, id: randomUUID() }, {}),
      ).resolves.toEqual({
        ok: true,
        data: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
      });

      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhk",
        fileName: "DHK_1.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhk",
        fileName: "DHK_2.pdf",
        fileType: "application/pdf",
        bytes: pdfV2,
      });
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhun",
        fileName: "DHUN_1.png",
        fileType: "image/png",
        bytes: pngBytes,
      });
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.ppdgsCurrentClassId,
        kind: "dhk",
        fileName: "DHK_PPDGS.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });

      const currentSemesterRows = await readSummaryRows(summaryService, {
        semesterId: fixture.semesterCurrentGanjilId,
      });

      expect(currentSemesterRows.map((row) => row.classId)).toEqual([
        fixture.ppdgsCurrentClassId,
        fixture.tieLowClassId,
        fixture.tieHighClassId,
      ]);
      expect(requireRow(currentSemesterRows, fixture.tieLowClassId)).toMatchObject({
        dhk: "sudah_unggah",
        dhun: "sudah_unggah",
        completedKinds: 2,
      });
      await expect(
        summaryService.getCompleteness(administrator, {
          semesterId: fixture.semesterCurrentGanjilId,
        }),
      ).resolves.toEqual({
        ok: true,
        data: { classCount: 3, dhkUploaded: 2, dhunUploaded: 1, completeClassCount: 1 },
      });

      const byProgram = await readSummaryRows(summaryService, { programId: fixture.programS2Id });

      expect(byProgram.map((row) => row.classId)).toEqual([
        fixture.tieLowClassId,
        fixture.tieHighClassId,
        fixture.s2InactiveGenapClassId,
      ]);

      const inactiveRows = await readSummaryRows(summaryService, {
        semesterId: fixture.semesterCurrentGenapInactiveId,
      });

      expect(inactiveRows.map((row) => row.classId)).toEqual([fixture.s2InactiveGenapClassId]);

      const combinedRows = await readSummaryRows(summaryService, {
        semesterId: fixture.semesterCurrentGanjilId,
        programId: fixture.programS2Id,
      });

      expect(combinedRows.map((row) => row.classId)).toEqual([
        fixture.tieLowClassId,
        fixture.tieHighClassId,
      ]);
      await expect(
        summaryService.getCompleteness(administrator, {
          semesterId: fixture.semesterCurrentGanjilId,
          programId: fixture.programS2Id,
        }),
      ).resolves.toEqual({
        ok: true,
        data: { classCount: 2, dhkUploaded: 1, dhunUploaded: 1, completeClassCount: 1 },
      });

      await expect(
        summaryService.listArchiveSummary(administrator, {
          semesterId: fixture.semesterCurrentGenapInactiveId,
          programId: fixture.programPpdgsId,
        }),
      ).resolves.toEqual({ ok: true, data: [] });
      await expect(
        summaryService.getCompleteness(administrator, {
          semesterId: fixture.semesterCurrentGenapInactiveId,
          programId: fixture.programPpdgsId,
        }),
      ).resolves.toEqual({
        ok: true,
        data: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
      });
    });
  });
});
