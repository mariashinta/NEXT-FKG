import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createStudentImportService } from "@/modules/master-data";
import { PostgresStudentImportRepository } from "@/modules/master-data/postgres-student-import-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { mahasiswa } from "@/server/db/schema";
import { createQaAdministratorId } from "./master-data-fixtures";
import { cleanupStudent, programService, studentService } from "./master-data-student-fixtures";

const studentImportRepository = new PostgresStudentImportRepository();
const studentImportService = createStudentImportService(studentImportRepository);
let administrator: Administrator | null = null;

function currentAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

describe("PostgreSQL student import transactions", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-005.05 AC-UMUM.03 rolls back failed import batches and preserves existing students", async () => {
    const actor = currentAdministrator();
    const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
    const code = `IMP-${suffix}`;

    const program = await programService.create(actor, {
      code,
      name: "Program Studi Rollback Uji",
      level: "S2",
      defaultCapacity: 20,
    });

    expect(program.ok).toBe(true);

    if (!program.ok) return;

    const existingNim = `P${suffix.slice(0, 10)}`;

    const importRows = Array.from({ length: 501 }, (_, index) => ({
      row: index + 2,
      nim: `R${suffix.slice(0, 6)}${String(index).padStart(5, "0")}`,
      name: index === 500 ? "Nama\u0000Tidak Valid" : `Mahasiswa Uji ${index}`,
      programCode: code,
      cohortYear: "2026",
      status: "aktif",
      email: "",
      phone: "",
    }));

    try {
      const existing = await studentService.create(actor, {
        nim: existingNim,
        name: "Mahasiswa Sebelumnya",
        cohortYear: 2026,
        programId: program.data.id,
      });

      expect(existing.ok).toBe(true);

      if (!existing.ok) return;

      const result = await studentImportService.importRows(actor, importRows);

      expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });

      const persistedRows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction
          .select({ nim: mahasiswa.nim })
          .from(mahasiswa)
          .where(inArray(mahasiswa.nim, [...importRows.map((row) => row.nim), existingNim])),
      );

      expect(persistedRows).toEqual([{ nim: existingNim }]);
    } finally {
      await cleanupStudent(actor.id, null, program.data.id);
    }
  });
});
