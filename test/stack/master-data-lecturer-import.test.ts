import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createLecturerImportService, createMasterDataService } from "@/modules/master-data";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import { PostgresLecturerImportRepository } from "@/modules/master-data/postgres-lecturer-import-repository";
import { createLecturerService } from "@/modules/master-data/lecturer-service";
import { PostgresLecturerRepository } from "@/modules/master-data/postgres-lecturer-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { dosen } from "@/server/db/schema";
import { createQaAdministratorId } from "./master-data-fixtures";

const importService = createLecturerImportService(new PostgresLecturerImportRepository());
const lecturerService = createLecturerService(new PostgresLecturerRepository());
let administrator: Administrator | null = null;

function currentAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function uniqueNip(): string {
  return `D${randomUUID().replaceAll("-", "").slice(0, 17)}`;
}

async function cleanupLecturers(nips: string[]): Promise<void> {
  await withIdentityRlsContext(currentAdministrator().id, (transaction) =>
    transaction.delete(dosen).where(inArray(dosen.nip, nips)),
  );
}

describe("PostgreSQL lecturer import", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-007.02 stores valid lecturers as active and reports the result", async () => {
    const actor = currentAdministrator();
    const nip = uniqueNip();

    const service = createMasterDataService(
      new MemoryMasterDataRepository(),
      undefined,
      importService,
    );

    try {
      const result = await service.importMasterRows(
        actor,
        "lecturer",
        new File(
          [`nip,nama,departemen\n${nip},Prof. Dr. Ahmad Fauzi,Konservasi Gigi`],
          "lecturers.csv",
        ),
      );

      expect(result).toMatchObject({
        ok: true,
        data: { inserted: 1, failed: 0, issues: [] },
      });

      const imported = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction
          .select({
            nip: dosen.nip,
            name: dosen.nama,
            department: dosen.departemen,
            active: dosen.isActive,
          })
          .from(dosen)
          .where(eq(dosen.nip, nip)),
      );

      expect(imported).toEqual([
        { nip, name: "Prof. Dr. Ahmad Fauzi", department: "Konservasi Gigi", active: true },
      ]);
    } finally {
      await cleanupLecturers([nip]);
    }
  });

  it("AC-MD-007.03 reports stored and in-file duplicate NIPs by source row", async () => {
    const actor = currentAdministrator();
    const existingNip = uniqueNip();
    const repeatedNip = uniqueNip();

    const existing = await lecturerService.create(actor, {
      nip: existingNip,
      name: "Dosen Sudah Ada",
      department: "Konservasi Gigi",
    });

    expect(existing.ok).toBe(true);

    try {
      const result = await importService.importRows(actor, [
        { row: 2, nip: existingNip, name: "Dosen Duplikat", department: "Konservasi Gigi" },
        { row: 3, nip: repeatedNip, name: "Dosen Pertama", department: "Periodonsia" },
        { row: 4, nip: repeatedNip, name: "Dosen Kedua", department: "Periodonsia" },
      ]);

      expect(result).toMatchObject({
        ok: true,
        data: {
          inserted: 1,
          failed: 2,
          issues: [
            { row: 2, field: "nip", message: "NIP sudah terdaftar." },
            { row: 4, field: "nip", message: "NIP berulang dalam berkas impor." },
          ],
        },
      });

      const imported = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select({ nip: dosen.nip }).from(dosen).where(eq(dosen.nip, repeatedNip)),
      );

      expect(imported).toEqual([{ nip: repeatedNip }]);
    } finally {
      await cleanupLecturers([existingNip, repeatedNip]);
    }
  });

  it("serializes concurrent lecturer imports with reverse NIP order", async () => {
    const actor = currentAdministrator();
    const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();

    const rows = Array.from({ length: 1200 }, (_, index) => ({
      row: index + 2,
      nip: `N${suffix}${String(index).padStart(4, "0")}`,
      name: `Dosen Uji ${index}`,
      department: "Departemen Uji",
    }));

    const reversedRows = rows.toReversed().map((row, index) => ({ ...row, row: index + 2 }));
    const nips = rows.map((row) => row.nip);

    try {
      const results = await Promise.all([
        importService.importRows(actor, rows),
        importService.importRows(actor, reversedRows),
      ]);

      expect(results.map((result) => result.ok)).toEqual([true, true]);
      expect(
        results
          .map((result) => (result.ok ? result.data.inserted : -1))
          .sort((first, second) => first - second),
      ).toEqual([0, nips.length]);

      const persistedRows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select({ nip: dosen.nip }).from(dosen).where(inArray(dosen.nip, nips)),
      );

      expect(persistedRows).toHaveLength(nips.length);
      expect(new Set(persistedRows.map((row) => row.nip))).toEqual(new Set(nips));
    } finally {
      await cleanupLecturers(nips);
    }
  });

  it("stores a valid batch and reports later NUL rows without rollback", async () => {
    const actor = currentAdministrator();
    const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();

    const rows = Array.from({ length: 502 }, (_, index) => ({
      row: index + 2,
      nip: `R${suffix}${String(index).padStart(4, "0")}`,
      name: index === 500 ? "Dosen\u0000Tidak Valid" : `Dosen Uji ${index}`,
      department: index === 501 ? "Departemen\u0000Tidak Valid" : "Departemen Uji",
    }));

    const nips = rows.map((row) => row.nip);

    try {
      const result = await importService.importRows(actor, rows);

      expect(result).toMatchObject({
        ok: true,
        data: {
          inserted: 500,
          failed: 2,
          issues: [
            { row: 502, field: "nama" },
            { row: 503, field: "departemen" },
          ],
        },
      });

      const persistedRows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select({ nip: dosen.nip }).from(dosen).where(inArray(dosen.nip, nips)),
      );

      expect(persistedRows).toHaveLength(500);
      expect(new Set(persistedRows.map((row) => row.nip))).toEqual(new Set(nips.slice(0, 500)));
    } finally {
      await cleanupLecturers(nips);
    }
  });

  it("rolls back an earlier lecturer batch when PostgreSQL rejects a later batch", async () => {
    const actor = currentAdministrator();

    const rows = Array.from({ length: 501 }, (_, index) => ({
      row: index + 2,
      nip: uniqueNip(),
      name: index === 500 ? "A".repeat(256) : `Dosen Uji ${index}`,
      department: "Departemen Uji",
    }));

    const nips = rows.map((row) => row.nip);

    try {
      await expect(
        new PostgresLecturerImportRepository().importLecturers(actor.id, rows),
      ).rejects.toMatchObject({ cause: { code: "22001" } });

      const persisted = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select({ nip: dosen.nip }).from(dosen).where(inArray(dosen.nip, nips)),
      );

      expect(persisted).toEqual([]);
    } finally {
      await cleanupLecturers(nips);
    }
  });
});
