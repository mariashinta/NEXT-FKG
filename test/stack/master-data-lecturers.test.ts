import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createLecturerService } from "@/modules/master-data/lecturer-service";
import { PostgresLecturerRepository } from "@/modules/master-data/postgres-lecturer-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createQaAdministratorId } from "./master-data-fixtures";

const service = createLecturerService(new PostgresLecturerRepository());
let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function uniqueNip(): string {
  return `D${randomUUID().replaceAll("-", "").slice(0, 17)}`;
}

async function createLecturer(
  nip: string,
  department: string,
  active?: boolean,
): Promise<{ id: string; nip: string }> {
  const result = await service.create(requireAdministrator(), {
    nip,
    name: `Dosen ${nip}`,
    department,
    active,
  });

  if (!result.ok) throw new Error(`Could not create lecturer: ${result.error.code}`);

  return result.data;
}

async function cleanupLecturer(id: string): Promise<void> {
  await withIdentityRlsContext(requireAdministrator().id, (transaction) =>
    transaction.execute(sql`DELETE FROM academic.dosen WHERE id = ${id}`),
  );
}

type AssignedLecturerFixture = {
  lecturerId: string;
  programId: string;
  yearId: string;
  courseId: string;
  classId: string;
};

async function createAssignedLecturerFixture(): Promise<AssignedLecturerFixture> {
  const fixture = {
    lecturerId: randomUUID(),
    programId: randomUUID(),
    yearId: randomUUID(),
    courseId: randomUUID(),
    classId: randomUUID(),
  };

  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const startYear = 1900 + (Number.parseInt(suffix.slice(0, 4), 16) % 8000);

  await withIdentityRlsContext(requireAdministrator().id, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${fixture.programId}, ${`PG-${suffix}`}, 'Prodi Uji', 'S2', 30)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${fixture.yearId}, ${startYear}, ${startYear + 1}, 'Ganjil')
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${fixture.courseId}, ${`MK-${suffix}`}, 'Mata Kuliah Uji', ${fixture.programId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.dosen (id, nip, nama, departemen)
      VALUES (${fixture.lecturerId}, ${uniqueNip()}, 'Dosen Uji', 'Departemen Uji')
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${fixture.classId}, ${fixture.courseId}, ${fixture.yearId}, ${fixture.programId},
        ${startYear}, 'Kelas Uji'
      )
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
      VALUES (${fixture.classId}, ${fixture.lecturerId}, 'pjmk')
    `);
  });

  return fixture;
}

async function cleanupAssignedLecturerFixture(fixture: AssignedLecturerFixture): Promise<void> {
  await withIdentityRlsContext(requireAdministrator().id, async (transaction) => {
    await transaction.execute(
      sql`DELETE FROM academic.kelas_dosen WHERE dosen_id = ${fixture.lecturerId}`,
    );
    await transaction.execute(sql`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`);
    await transaction.execute(sql`DELETE FROM academic.dosen WHERE id = ${fixture.lecturerId}`);
    await transaction.execute(sql`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`);
    await transaction.execute(sql`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.yearId}`);
    await transaction.execute(
      sql`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`,
    );
  });
}

describe("Dosen service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-006.01 creates an active lecturer and returns it in list and detail", async () => {
    const nip = uniqueNip();
    const created = await createLecturer(nip, "Konservasi Gigi");

    try {
      const detail = await service.get(requireAdministrator(), created.id);

      const listed = await service.list(requireAdministrator(), {
        department: "Konservasi Gigi",
        search: nip,
      });

      const eligible = await service.eligibleLecturers(requireAdministrator(), {
        department: "Konservasi Gigi",
        search: nip,
      });

      expect(detail).toMatchObject({
        ok: true,
        data: { id: created.id, nip, department: "Konservasi Gigi", active: true },
      });
      expect(listed).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: created.id, nip })], total: 1 },
      });
      expect(eligible).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: created.id, nip, active: true })] },
      });
    } finally {
      await cleanupLecturer(created.id);
    }
  });

  it("AC-MD-006.02 rejects duplicate NIP on create and update", async () => {
    const nipPrefix = `D${randomUUID().replaceAll("-", "").slice(0, 12)}`;
    const firstNip = `${nipPrefix}0001`;
    const secondNip = `${nipPrefix}0002`;
    const first = await createLecturer(firstNip, "Bedah Mulut");
    const second = await createLecturer(secondNip, "Ortodonti");

    try {
      const duplicateCreate = await service.create(requireAdministrator(), {
        nip: firstNip,
        name: "Dosen Duplikat",
        department: "Bedah Mulut",
      });

      const duplicateUpdate = await service.update(requireAdministrator(), second.id, {
        nip: firstNip,
      });

      const unchanged = await service.get(requireAdministrator(), second.id);

      expect(duplicateCreate).toMatchObject({
        ok: false,
        error: { code: "CONFLICT", message: expect.stringContaining("NIP harus unik") },
      });
      expect(duplicateUpdate).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
      expect(unchanged).toMatchObject({ ok: true, data: { nip: secondNip } });
    } finally {
      await cleanupLecturer(first.id);
      await cleanupLecturer(second.id);
    }
  });

  it("AC-MD-006.03 updates lecturer details and the active status", async () => {
    const created = await createLecturer(uniqueNip(), "Konservasi Gigi");

    try {
      const updated = await service.update(requireAdministrator(), created.id, {
        name: "Dosen Tidak Aktif",
        department: "Radiologi Kedokteran Gigi",
        active: false,
      });

      const detail = await service.get(requireAdministrator(), created.id);

      const listed = await service.list(requireAdministrator(), {
        department: "Radiologi Kedokteran Gigi",
        active: false,
      });

      const eligible = await service.eligibleLecturers(requireAdministrator(), {
        department: "Radiologi Kedokteran Gigi",
      });

      expect(updated).toMatchObject({
        ok: true,
        data: {
          id: created.id,
          name: "Dosen Tidak Aktif",
          department: "Radiologi Kedokteran Gigi",
          active: false,
        },
      });
      expect(detail).toEqual(updated);
      expect(listed).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: created.id, active: false })] },
      });
      expect(eligible).toMatchObject({ ok: true, data: { items: [], total: 0 } });
    } finally {
      await cleanupLecturer(created.id);
    }
  });

  it("removes an unassigned lecturer and returns NOT_FOUND on the following read", async () => {
    const created = await createLecturer(uniqueNip(), "Konservasi Gigi");

    try {
      const removed = await service.remove(requireAdministrator(), created.id);
      const detail = await service.get(requireAdministrator(), created.id);

      expect(removed).toEqual({ ok: true, data: { id: created.id } });
      expect(detail).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    } finally {
      await cleanupLecturer(created.id);
    }
  });

  it("AC-MD-006.04 refuses to delete a lecturer assigned to a class and keeps the history", async () => {
    const fixture = await createAssignedLecturerFixture();

    try {
      const removed = await service.remove(requireAdministrator(), fixture.lecturerId);

      expect(removed).toMatchObject({
        ok: false,
        error: { code: "MASTER_IN_USE" },
      });

      const detail = await service.get(requireAdministrator(), fixture.lecturerId);

      expect(detail).toMatchObject({ ok: true, data: { id: fixture.lecturerId } });

      const [assignment] = await withIdentityRlsContext(requireAdministrator().id, (transaction) =>
        transaction.execute<{ count: number }>(sql`
          SELECT count(*)::int AS count
          FROM academic.kelas_dosen
          WHERE dosen_id = ${fixture.lecturerId} AND kelas_id = ${fixture.classId}
        `),
      );

      expect(assignment).toEqual({ count: 1 });
    } finally {
      await cleanupAssignedLecturerFixture(fixture);
    }
  });
});
