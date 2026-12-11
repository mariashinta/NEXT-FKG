import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchiveUploadService } from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { createClassesService } from "@/modules/classes";
import { PostgresClassesRepository } from "@/modules/classes/server";
import { createDashboardService } from "@/modules/dashboard";
import { PostgresDashboardRepository } from "@/modules/dashboard/server";
import { findAdministratorByVerifiedAuthUserId, type Administrator } from "@/modules/identity";
import { createDashboardCountsService } from "@/modules/master-data";
import { PostgresDashboardCountsRepository } from "@/modules/master-data/server";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  closeArchiveRemoveFixtures,
  uploadCompletedArchiveFixture,
} from "./archive-remove-fixtures";
import {
  closeDashboardSummaryFixtures,
  withDashboardSummaryFixture,
} from "./dashboard-summary-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfV1 = new TextEncoder().encode("%PDF-1.7 dashboard v1");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 dashboard v2");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x44]);

describe("dashboard operational summary PostgreSQL integration", () => {
  const dashboardRepository = new PostgresDashboardRepository();
  const dashboardService = createDashboardService(dashboardRepository);

  const masterCountsService = createDashboardCountsService(new PostgresDashboardCountsRepository());

  const classesService = createClassesService(new PostgresClassesRepository());

  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveRemoveFixtures();
    await closeDashboardSummaryFixtures();
  });

  it("AC-DASH-001.02 SEC-04 enforces RLS for non-administrator callers and maps invalid actor failures safely", async () => {
    const nonAdmin = { ...administrator, id: randomUUID() };

    await expect(dashboardService.getOperationalSummary(nonAdmin)).resolves.toMatchObject({
      ok: true,
      data: {
        programCount: 0,
        activeClassCount: 0,
        activeStudentCount: 0,
        classes: { ok: true, data: [] },
        archive: {
          ok: true,
          data: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
        },
      },
    });

    await expect(masterCountsService.dashboardCounts(nonAdmin)).resolves.toEqual({
      ok: true,
      data: { programCount: 0, activeStudentCount: 0 },
    });

    await expect(classesService.countClassesInActiveSemesters(nonAdmin)).resolves.toEqual({
      ok: true,
      data: 0,
    });

    await expect(
      dashboardService.getOperationalSummary({ ...administrator, id: "invalid-id" }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR" },
    });
  });

  it("AC-DASH-001.01 AC-DASH-001.02 AC-UMUM.02 SEC-04 aggregates master, active classes, and archive completeness across zero and two active semesters and keeps one snapshot under concurrent writes", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(store));

    await withDashboardSummaryFixture(administrator, store, async (fixture, keys) => {
      const expectedPrograms = fixture.baselineProgramCount + 2;
      const expectedActiveStudents = fixture.baselineActiveStudentCount + 2;

      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classInactiveId,
        kind: "dhk",
        fileName: "DHK_Inactive.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });

      await expect(dashboardService.getOperationalSummary(administrator)).resolves.toMatchObject({
        ok: true,
        data: {
          programCount: expectedPrograms,
          activeClassCount: 0,
          activeStudentCount: expectedActiveStudents,
          classes: { ok: true, data: [] },
          archive: {
            ok: true,
            data: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
          },
        },
      });
      await expect(masterCountsService.dashboardCounts(administrator)).resolves.toEqual({
        ok: true,
        data: { programCount: expectedPrograms, activeStudentCount: expectedActiveStudents },
      });
      await expect(classesService.countClassesInActiveSemesters(administrator)).resolves.toEqual({
        ok: true,
        data: 0,
      });

      await withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          UPDATE academic.tahun_ajaran
          SET is_active = true
          WHERE id IN (${fixture.semesterGanjilId}, ${fixture.semesterGenapId})
        `);
      });

      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classGanjilCompleteId,
        kind: "dhk",
        fileName: "DHK_1.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classGanjilCompleteId,
        kind: "dhk",
        fileName: "DHK_2.pdf",
        fileType: "application/pdf",
        bytes: pdfV2,
      });
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classGanjilCompleteId,
        kind: "dhun",
        fileName: "DHUN_1.png",
        fileType: "image/png",
        bytes: pngBytes,
      });
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classGanjilPartialId,
        kind: "dhk",
        fileName: "DHK_Partial.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classGenapPartialId,
        kind: "dhun",
        fileName: "DHUN_Genap.png",
        fileType: "image/png",
        bytes: pngBytes,
      });

      const activeSummary = await dashboardService.getOperationalSummary(administrator);

      expect(activeSummary).toMatchObject({
        ok: true,
        data: {
          programCount: expectedPrograms,
          activeClassCount: 3,
          activeStudentCount: expectedActiveStudents,
          archive: {
            ok: true,
            data: { classCount: 3, dhkUploaded: 2, dhunUploaded: 2, completeClassCount: 1 },
          },
        },
      });

      if (!activeSummary.ok || !activeSummary.data.classes.ok) {
        throw new Error("Expected the active class table to be available.");
      }

      expect(activeSummary.data.classes.data.map((row) => row.id)).toEqual([
        fixture.classGanjilPartialId,
        fixture.classGenapPartialId,
        fixture.classGanjilCompleteId,
      ]);
      expect(activeSummary.data.classes.data).toEqual([
        expect.objectContaining({ dhk: "sudah_unggah", dhun: "menunggu" }),
        expect.objectContaining({ dhk: "menunggu", dhun: "sudah_unggah" }),
        expect.objectContaining({ dhk: "sudah_unggah", dhun: "sudah_unggah" }),
      ]);
      await expect(classesService.countClassesInActiveSemesters(administrator)).resolves.toEqual({
        ok: true,
        data: 3,
      });
      await expect(
        dashboardService.getOperationalSummary({ ...administrator, id: randomUUID() }),
      ).resolves.toMatchObject({
        ok: true,
        data: {
          programCount: 0,
          activeClassCount: 0,
          activeStudentCount: 0,
          classes: { ok: true, data: [] },
          archive: {
            ok: true,
            data: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
          },
        },
      });

      const snapshotBeforeConcurrentWrite = await dashboardRepository.readInSnapshot(
        administrator.id,
        async (reader) => {
          const counts = await reader.dashboardCounts();
          const activeClassCount = await reader.countClassesInActiveSemesters();

          const extraProgramId = randomUUID();
          const extraClassId = randomUUID();
          fixture.extraProgramIds.push(extraProgramId);
          fixture.extraClassIds.push(extraClassId);

          await withIdentityRlsContext(administrator.id, async (concurrentTx) => {
            await concurrentTx.execute(sql`
              INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
              VALUES (${extraProgramId}, ${`CONC-${extraProgramId.slice(0, 8)}`}, 'Prodi Konkuren', 'S3', 10)
            `);
            await concurrentTx.execute(sql`
              INSERT INTO academic.kelas (
                id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
              ) VALUES (
                ${extraClassId}, ${fixture.courseS2Id}, ${fixture.semesterGenapId}, ${fixture.programS2Id}, 9960, 'S2 - MIKG - 9960'
              )
            `);
          });

          const semesters = await reader.activeSemesters();
          let archiveClassCount = 0;

          for (const semester of semesters) {
            const part = await reader.getArchiveCompleteness({ semesterId: semester.id });
            archiveClassCount += part.classCount;
          }

          return { counts, activeClassCount, archiveClassCount };
        },
      );

      expect(snapshotBeforeConcurrentWrite).toEqual({
        counts: { programCount: expectedPrograms, activeStudentCount: expectedActiveStudents },
        activeClassCount: 3,
        archiveClassCount: 3,
      });

      await expect(dashboardService.getOperationalSummary(administrator)).resolves.toMatchObject({
        ok: true,
        data: {
          programCount: expectedPrograms + 1,
          activeClassCount: 4,
          activeStudentCount: expectedActiveStudents,
          archive: {
            ok: true,
            data: { classCount: 4, dhkUploaded: 2, dhunUploaded: 2, completeClassCount: 1 },
          },
        },
      });
    });
  });
});
