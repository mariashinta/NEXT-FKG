import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchiveSummaryExportGetHandler } from "@/app/api/archive/summary/export/export-handler";
import {
  createArchiveRemoveService,
  createArchiveSummaryService,
  createArchiveUploadService,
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
const pdfV1 = new TextEncoder().encode("%PDF-1.7 stack export v1");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x45]);

describe("archive summary CSV export PostgreSQL integration", () => {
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

  it("AC-AR-005.01 AC-AR-005.03 AC-AR-005.04 AC-AR-005.05 SEC-04 exports live PostgreSQL snapshots through the handler across mutations and filters", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const summaryService = createArchiveSummaryService(repository);
    const uploadService = createArchiveUploadService(repository);
    const removeService = createArchiveRemoveService(repository);

    const handler = createArchiveSummaryExportGetHandler({
      authorize: async () => ({ ok: true, administrator }),
      service: summaryService,
    });

    await withArchiveSummaryFixture(administrator, store, async (fixture, keys) => {
      const nonAdminHandler = createArchiveSummaryExportGetHandler({
        authorize: async () => ({
          ok: true,
          administrator: { ...administrator, id: randomUUID() },
        }),
        service: summaryService,
      });

      const nonAdminResponse = await nonAdminHandler(
        new Request("http://localhost/api/archive/summary/export"),
      );

      expect(nonAdminResponse.status).toBe(200);
      await expect(nonAdminResponse.text()).resolves.toBe(
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n",
      );

      const dhkUpload = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhk",
        fileName: "DHK_1.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });

      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhun",
        fileName: "DHUN_1.png",
        fileType: "image/png",
        bytes: pngBytes,
      });

      const filteredAfterUpload = await handler(
        new Request(
          `http://localhost/api/archive/summary/export?semesterId=${fixture.semesterCurrentGanjilId}&programId=${fixture.programS2Id}`,
        ),
      );

      expect(filteredAfterUpload.status).toBe(200);
      expect(filteredAfterUpload.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
      expect(filteredAfterUpload.headers.get("Content-Disposition")).toBe(
        'attachment; filename="rekap-arsip.csv"',
      );
      expect(filteredAfterUpload.headers.get("Cache-Control")).toBe("no-store");
      expect(filteredAfterUpload.headers.get("X-Content-Type-Options")).toBe("nosniff");
      await expect(filteredAfterUpload.text()).resolves.toBe(
        [
          "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
          "Ganjil 9971/9972,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 9971,Sudah Unggah,Sudah Unggah,100%",
          "Ganjil 9971/9972,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 9971,Menunggu,Menunggu,0%",
          "",
        ].join("\n"),
      );

      const removeDhk = await removeService.remove(administrator, {
        classId: fixture.tieLowClassId,
        archiveId: dhkUpload.archiveId,
        requestId: randomUUID(),
      });

      expect(removeDhk).toMatchObject({ ok: true, data: { status: "completed" } });

      const filteredAfterDelete = await handler(
        new Request(
          `http://localhost/api/archive/summary/export?semesterId=${fixture.semesterCurrentGanjilId}&programId=${fixture.programS2Id}`,
        ),
      );

      expect(filteredAfterDelete.status).toBe(200);
      await expect(filteredAfterDelete.text()).resolves.toBe(
        [
          "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
          "Ganjil 9971/9972,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 9971,Menunggu,Sudah Unggah,50%",
          "Ganjil 9971/9972,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 9971,Menunggu,Menunggu,0%",
          "",
        ].join("\n"),
      );

      const emptyScopeResponse = await handler(
        new Request(
          `http://localhost/api/archive/summary/export?semesterId=${fixture.semesterCurrentGenapInactiveId}&programId=${fixture.programPpdgsId}`,
        ),
      );

      expect(emptyScopeResponse.status).toBe(200);
      await expect(emptyScopeResponse.text()).resolves.toBe(
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n",
      );
    });
  });
});
