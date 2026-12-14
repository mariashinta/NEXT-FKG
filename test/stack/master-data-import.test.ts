import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createMasterDataService, createStudentImportService } from "@/modules/master-data";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import { PostgresStudentImportRepository } from "@/modules/master-data/postgres-student-import-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { mahasiswa } from "@/server/db/schema";
import { createQaAdministratorId } from "./master-data-fixtures";
import { cleanupStudent, programService, studentService } from "./master-data-student-fixtures";

const studentImportService = createStudentImportService(new PostgresStudentImportRepository());

const masterDataService = createMasterDataService(
  new MemoryMasterDataRepository(),
  studentImportService,
);

let administrator: Administrator | null = null;

function currentAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function uniqueSuffix(): string {
  return randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
}

function createStudentFile(rows: string[]): File {
  return new File(
    [
      [
        ["nim", "nama", "kode_prodi", "angkatan", "status", "email", "no_telepon"].join(","),
        ...rows,
      ].join("\n"),
    ],
    "students.csv",
  );
}

function nimFor(suffix: string, index: number): string {
  return `I${suffix.slice(0, 10)}${String(index).padStart(2, "0")}`;
}

describe("PostgreSQL student import", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-005.02 saves valid students and reports inserted and failed counts", async () => {
    const actor = currentAdministrator();
    const suffix = uniqueSuffix();
    const code = `IMP-${suffix}`;
    const firstNim = nimFor(suffix, 1);
    const secondNim = nimFor(suffix, 2);

    const program = await programService.create(actor, {
      code,
      name: "Program Studi Impor Uji",
      level: "S2",
      defaultCapacity: 20,
    });

    expect(program.ok).toBe(true);

    if (!program.ok) return;

    try {
      const result = await masterDataService.importMasterRows(
        actor,
        "student",
        createStudentFile([
          `${firstNim},Sarah Amanda,${code},2026,,,,`,
          `${secondNim},Budi Wicaksono,${code},2025,cuti,budi@example.test,081234567890`,
        ]),
      );

      expect(result).toMatchObject({
        ok: true,
        data: { inserted: 2, failed: 0, issues: [] },
      });

      const rows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction
          .select({
            nim: mahasiswa.nim,
            status: mahasiswa.status,
            programId: mahasiswa.programStudiId,
          })
          .from(mahasiswa)
          .where(inArray(mahasiswa.nim, [firstNim, secondNim])),
      );

      expect(rows).toHaveLength(2);
      expect(rows).toEqual(
        expect.arrayContaining([
          { nim: firstNim, status: "aktif", programId: program.data.id },
          { nim: secondNim, status: "cuti", programId: program.data.id },
        ]),
      );
    } finally {
      await cleanupStudent(actor.id, null, program.data.id);
    }
  });

  it("AC-MD-005.03 reports stored and in-file duplicate NIMs by source row", async () => {
    const actor = currentAdministrator();
    const suffix = uniqueSuffix();
    const code = `IMP-${suffix}`;
    const existingNim = nimFor(suffix, 1);
    const repeatedNim = nimFor(suffix, 2);

    const program = await programService.create(actor, {
      code,
      name: "Program Studi Duplikat Uji",
      level: "S2",
      defaultCapacity: 20,
    });

    expect(program.ok).toBe(true);

    if (!program.ok) return;

    try {
      const existing = await studentService.create(actor, {
        nim: existingNim,
        name: "Mahasiswa Sudah Ada",
        cohortYear: 2026,
        programId: program.data.id,
      });

      expect(existing.ok).toBe(true);

      if (!existing.ok) return;

      const result = await masterDataService.importMasterRows(
        actor,
        "student",
        createStudentFile([
          `${existingNim},Duplikat Basis Data,${code},2026,,,`,
          `${repeatedNim},Mahasiswa Pertama,${code},2026,,,`,
          `${repeatedNim},Mahasiswa Kedua,${code},2026,,,`,
        ]),
      );

      expect(result).toMatchObject({
        ok: true,
        data: {
          inserted: 1,
          failed: 2,
          issues: [
            { row: 2, field: "nim", message: "NIM sudah terdaftar." },
            { row: 4, field: "nim", message: "NIM berulang dalam berkas impor." },
          ],
        },
      });

      const imported = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction
          .select({ nim: mahasiswa.nim })
          .from(mahasiswa)
          .where(eq(mahasiswa.nim, repeatedNim)),
      );

      expect(imported).toEqual([{ nim: repeatedNim }]);
    } finally {
      await cleanupStudent(actor.id, null, program.data.id);
    }
  });

  it("AC-MD-005.05 saves only valid program rows from a mixed import", async () => {
    const actor = currentAdministrator();
    const suffix = uniqueSuffix();
    const code = `IMP-${suffix}`;
    const validNim = nimFor(suffix, 1);
    const unknownProgramCode = `MISSING-${suffix}`;

    const program = await programService.create(actor, {
      code,
      name: "Program Studi Campuran Uji",
      level: "S2",
      defaultCapacity: 20,
    });

    expect(program.ok).toBe(true);

    if (!program.ok) return;

    try {
      const result = await masterDataService.importMasterRows(
        actor,
        "student",
        createStudentFile([
          `${validNim},Mahasiswa Valid,${code},2026,,,`,
          `${nimFor(suffix, 2)},Mahasiswa Prodi Salah,${unknownProgramCode},2026,,,`,
        ]),
      );

      expect(result).toMatchObject({
        ok: true,
        data: {
          inserted: 1,
          failed: 1,
          issues: [{ row: 3, field: "kode_prodi", message: "Program studi tidak ditemukan." }],
        },
      });

      const rows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction
          .select({ nim: mahasiswa.nim })
          .from(mahasiswa)
          .where(eq(mahasiswa.nim, validNim)),
      );

      expect(rows).toEqual([{ nim: validNim }]);
    } finally {
      await cleanupStudent(actor.id, null, program.data.id);
    }
  });
});
