import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { createProgramService } from "@/modules/master-data/program-service";
import { PostgresProgramRepository } from "@/modules/master-data/postgres-program-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { sql } from "drizzle-orm";
import { createQaAdministratorId } from "./master-data-fixtures";

const service = createProgramService(new PostgresProgramRepository());
let administrator: Awaited<ReturnType<typeof findAdministratorByVerifiedAuthUserId>>;

async function cleanupProgram(id: string, courseId?: string): Promise<void> {
  if (!administrator) return;

  await withIdentityRlsContext(administrator.id, async (transaction) => {
    if (courseId) {
      await transaction.execute(sql`DELETE FROM academic.mata_kuliah WHERE id = ${courseId}`);
    }

    await transaction.execute(sql`DELETE FROM academic.program_studi WHERE id = ${id}`);
  });
}

describe("Program Studi service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-001.01 saves a valid program and returns it in the paginated list", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const code = `TDD-${randomUUID().slice(0, 8)}`;

    const created = await service.create(administrator, {
      code,
      name: "Program Studi Uji",
      level: "S2",
      defaultCapacity: 12,
    });

    expect(created.ok).toBe(true);

    if (!created.ok) return;

    expect(created).toMatchObject({
      ok: true,
      data: { code, name: "Program Studi Uji", level: "S2", defaultCapacity: 12 },
    });

    try {
      const listed = await service.list(administrator, { search: code, page: 1, limit: 1 });

      expect(listed).toMatchObject({
        ok: true,
        data: { items: [{ id: created.data.id, code }], page: 1, limit: 1, total: 1 },
      });
    } finally {
      await cleanupProgram(created.data.id);
    }
  });

  it("AC-MD-001.02 AC-UMUM.02 returns updated program data from the next list and detail reads", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const code = `TDD-${randomUUID().slice(0, 8)}`;

    const created = await service.create(administrator, {
      code,
      name: "Program Studi Sebelum Ubah",
      level: "S2",
      defaultCapacity: 12,
    });

    expect(created.ok).toBe(true);

    if (!created.ok) return;

    try {
      const updated = await service.update(administrator, created.data.id, {
        name: "Program Studi Setelah Ubah",
        level: "S3",
        defaultCapacity: 20,
      });

      const detail = await service.get(administrator, created.data.id);
      const listed = await service.list(administrator, { search: code, page: 1, limit: 1 });

      expect(updated).toMatchObject({
        ok: true,
        data: {
          id: created.data.id,
          name: "Program Studi Setelah Ubah",
          level: "S3",
          defaultCapacity: 20,
        },
      });
      expect(detail).toMatchObject({
        ok: true,
        data: {
          id: created.data.id,
          name: "Program Studi Setelah Ubah",
          level: "S3",
          defaultCapacity: 20,
        },
      });
      expect(listed).toMatchObject({
        ok: true,
        data: {
          items: [
            {
              id: created.data.id,
              name: "Program Studi Setelah Ubah",
              level: "S3",
              defaultCapacity: 20,
            },
          ],
          total: 1,
        },
      });
    } finally {
      await cleanupProgram(created.data.id);
    }
  });

  it("rejects an update containing only undefined fields and preserves the timestamp", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const code = `TDD-${randomUUID().slice(0, 8)}`;

    const created = await service.create(administrator, {
      code,
      name: "Program Studi Sebelum Ubah",
      level: "S2",
      defaultCapacity: 12,
    });

    expect(created.ok).toBe(true);

    if (!created.ok) return;

    try {
      const updated = await service.update(administrator, created.data.id, { name: undefined });
      const detail = await service.get(administrator, created.data.id);

      expect(updated).toMatchObject({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          issues: expect.arrayContaining([expect.objectContaining({ field: "changes" })]),
        },
      });
      expect(detail).toMatchObject({
        ok: true,
        data: { name: "Program Studi Sebelum Ubah", updatedAt: created.data.updatedAt },
      });
    } finally {
      await cleanupProgram(created.data.id);
    }
  });

  it("AC-MD-001.03 reports duplicate program codes as conflicts", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const firstCode = `TDD-${randomUUID().slice(0, 8)}`;
    const secondCode = `TDD-${randomUUID().slice(0, 8)}`;

    const first = await service.create(administrator, {
      code: firstCode,
      name: "Program Studi Pertama",
      level: "S2",
      defaultCapacity: 10,
    });

    const second = await service.create(administrator, {
      code: secondCode,
      name: "Program Studi Kedua",
      level: "S3",
      defaultCapacity: 15,
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    if (!first.ok || !second.ok) return;

    try {
      const duplicateCreate = await service.create(administrator, {
        code: firstCode,
        name: "Kode Duplikat",
        level: "S2",
        defaultCapacity: 5,
      });

      const duplicateUpdate = await service.update(administrator, second.data.id, {
        code: firstCode,
      });

      const unchanged = await service.get(administrator, second.data.id);

      expect(duplicateCreate).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
      expect(duplicateUpdate).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
      expect(unchanged).toMatchObject({ ok: true, data: { code: secondCode } });
    } finally {
      await cleanupProgram(first.data.id);
      await cleanupProgram(second.data.id);
    }
  });

  it("returns NOT_FOUND for a missing program on detail, update, and remove", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const missingId = randomUUID();
    const detail = await service.get(administrator, missingId);
    const update = await service.update(administrator, missingId, { name: "Program Baru" });
    const remove = await service.remove(administrator, missingId);

    expect(detail).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(update).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(remove).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("removes an unreferenced program and returns its ID", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const code = `TDD-${randomUUID().slice(0, 8)}`;

    const created = await service.create(administrator, {
      code,
      name: "Program Studi Dihapus",
      level: "S2",
      defaultCapacity: 12,
    });

    expect(created.ok).toBe(true);

    if (!created.ok) return;

    try {
      const removed = await service.remove(administrator, created.data.id);
      const detail = await service.get(administrator, created.data.id);

      expect(removed).toEqual({ ok: true, data: { id: created.data.id } });
      expect(detail).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    } finally {
      await cleanupProgram(created.data.id);
    }
  });

  it("AC-MD-001.04 rejects deleting an in-use program and retains its reference", async () => {
    if (!administrator) throw new Error("The QA user must have an Administrator profile.");

    const code = `TDD-${randomUUID().slice(0, 8)}`;
    const courseId = randomUUID();

    const created = await service.create(administrator, {
      code,
      name: "Program Studi Berelasi",
      level: "S2",
      defaultCapacity: 10,
    });

    expect(created.ok).toBe(true);

    if (!created.ok) return;

    try {
      await withIdentityRlsContext(administrator.id, (transaction) =>
        transaction.execute(sql`
          INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
          VALUES (${courseId}, ${`MK-${code}`}, 'Mata Kuliah Uji', ${created.data.id})
        `),
      );

      const removed = await service.remove(administrator, created.data.id);

      const [counts] = await withIdentityRlsContext(administrator.id, (transaction) =>
        transaction.execute<{ program_count: number; course_count: number }>(sql`
          SELECT
            (SELECT count(*)::int FROM academic.program_studi WHERE id = ${created.data.id}) AS program_count,
            (SELECT count(*)::int FROM academic.mata_kuliah WHERE id = ${courseId}) AS course_count
        `),
      );

      expect(removed).toMatchObject({
        ok: false,
        error: { code: "MASTER_IN_USE" },
      });
      expect(counts).toEqual({ program_count: 1, course_count: 1 });
    } finally {
      await cleanupProgram(created.data.id, courseId);
    }
  });
});
