import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelasMahasiswa } from "@/server/db/schema";
import { createQaAdministratorId } from "./master-data-fixtures";
import {
  cleanupStudent,
  programService,
  studentService,
  withReferencedStudentFixture,
  withStudentFixture,
} from "./master-data-student-fixtures";

let administrator: Awaited<ReturnType<typeof findAdministratorByVerifiedAuthUserId>>;

describe("Mahasiswa service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-004.01 saves a student and returns it from a filtered list", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

    const program = await programService.create(administrator, {
      code: "TDD-" + suffix,
      name: "Program Studi Mahasiswa Uji",
      level: "S2",
      defaultCapacity: 20,
    });

    expect(program.ok).toBe(true);

    if (!program.ok) return;

    const nim = "TDD" + suffix;
    const name = "Dewi Mahasiswa TDD";
    const cohortYear = new Date().getFullYear();
    let studentId: string | null = null;

    try {
      const created = await studentService.create(administrator, {
        nim,
        name,
        cohortYear,
        programId: program.data.id,
      });

      expect(created).toMatchObject({
        ok: true,
        data: {
          nim,
          name,
          programId: program.data.id,
          status: "aktif",
          email: null,
          phone: null,
        },
      });

      if (!created.ok) return;

      studentId = created.data.id;

      const listed = await studentService.list(administrator, {
        search: "dEwI mAhAsIsWa tDd",
        programId: program.data.id,
        cohortYear,
        status: "aktif",
        page: 1,
        limit: 25,
      });

      expect(listed).toMatchObject({
        ok: true,
        data: {
          items: [{ id: studentId, nim, name }],
          page: 1,
          limit: 25,
          total: 1,
        },
      });

      const foundByNim = await studentService.list(administrator, {
        search: nim.slice(2, 8).toLowerCase(),
        page: 1,
        limit: 25,
      });

      expect(foundByNim).toMatchObject({
        ok: true,
        data: { items: [{ id: studentId, nim }], total: 1 },
      });
    } finally {
      await cleanupStudent(administrator.id, studentId, program.data.id);
    }
  });

  it("AC-MD-004.02 rejects duplicate NIM when updating and preserves the original record", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
    const actor = administrator;

    await withStudentFixture(actor, async (student, programId) => {
      const second = await studentService.create(actor, {
        nim: `TDD${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`,
        name: "Mahasiswa Pembanding",
        cohortYear: new Date().getFullYear(),
        programId,
      });

      expect(second.ok).toBe(true);

      if (!second.ok) return;

      try {
        const duplicateCreate = await studentService.create(actor, {
          nim: student.nim,
          name: "NIM Duplikat",
          cohortYear: new Date().getFullYear(),
          programId,
        });

        const duplicate = await studentService.update(actor, student.id, {
          nim: second.data.nim,
        });

        const unchanged = await studentService.get(actor, student.id);

        expect(duplicateCreate).toMatchObject({
          ok: false,
          error: {
            code: "CONFLICT",
            message: "NIM harus unik. Gunakan NIM yang belum terdaftar.",
          },
        });
        expect(duplicate).toMatchObject({
          ok: false,
          error: {
            code: "CONFLICT",
            message: "NIM harus unik. Gunakan NIM yang belum terdaftar.",
          },
        });
        expect(unchanged).toMatchObject({ ok: true, data: { id: student.id, nim: student.nim } });
      } finally {
        await studentService.remove(actor, second.data.id);
      }
    });
  });

  it("AC-MD-004.03 updates, reads, and removes an unreferenced student", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
    const actor = administrator;

    await withStudentFixture(actor, async (student) => {
      const updated = await studentService.update(actor, student.id, {
        name: "Dewi Mahasiswa Diperbarui",
        status: "cuti",
        phone: "081234567890",
      });

      const detail = await studentService.get(actor, student.id);

      expect(updated).toMatchObject({
        ok: true,
        data: {
          id: student.id,
          nim: student.nim,
          name: "Dewi Mahasiswa Diperbarui",
          status: "cuti",
          phone: "081234567890",
        },
      });
      expect(detail).toMatchObject({
        ok: true,
        data: { id: student.id, name: "Dewi Mahasiswa Diperbarui", status: "cuti" },
      });

      const removed = await studentService.remove(actor, student.id);
      const afterRemoval = await studentService.get(actor, student.id);

      expect(removed).toEqual({ ok: true, data: { id: student.id } });
      expect(afterRemoval).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    });
  });

  it("AC-MD-004.04 refuses to remove a student with class history and keeps the references", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
    const actor = administrator;

    await withReferencedStudentFixture(actor, async (studentId, nim, classId) => {
      const result = await studentService.remove(actor, studentId);
      const detail = await studentService.get(actor, studentId);

      const references = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction
          .select({ id: kelasMahasiswa.id })
          .from(kelasMahasiswa)
          .where(eq(kelasMahasiswa.kelasId, classId)),
      );

      expect(result).toMatchObject({ ok: false, error: { code: "MASTER_IN_USE" } });
      expect(detail).toMatchObject({ ok: true, data: { id: studentId, nim } });
      expect(references).toHaveLength(1);
    });
  });
});
