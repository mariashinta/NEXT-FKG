import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryMasterDataRepository } from "./memory-repository";
import { createMasterDataService } from "./service";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

const seededProgramId = "68cc047d-0864-4207-a41b-1674139a1fac";

describe("memory master-data program and student store", () => {
  it("AC-MD-001.01 lists newly created study programs with filters, ordering, and total", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const service = createMasterDataService(new MemoryMasterDataRepository());

    const createdS2 = await service.create(actorResult.data, "program", {
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
      defaultCapacity: 30,
    });

    const createdPpdgs = await service.create(actorResult.data, "program", {
      code: "PPDGS-KONS",
      name: "Konservasi Gigi",
      level: "PPDGS",
      defaultCapacity: 15,
    });

    expect(createdS2.ok).toBe(true);
    expect(createdPpdgs.ok).toBe(true);

    const unfiltered = await service.list(actorResult.data, "program");

    expect(unfiltered).toMatchObject({
      ok: true,
      data: {
        total: 2,
        items: [
          expect.objectContaining({ code: "PPDGS-KONS" }),
          expect.objectContaining({ code: "S2-MIKG" }),
        ],
      },
    });

    const filtered = await service.list(actorResult.data, "program", {
      level: "S2",
      search: "mikg",
    });

    expect(filtered).toMatchObject({
      ok: true,
      data: {
        total: 1,
        items: [expect.objectContaining({ code: "S2-MIKG" })],
      },
    });
  });

  it("AC-MD-004.01 AC-MD-004.03 lists newly created students and persists student profile edits", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const service = createMasterDataService(new MemoryMasterDataRepository());

    const second = await service.create(actorResult.data, "student", {
      nim: "042111002",
      name: "Before",
      cohortYear: 2026,
      programId: seededProgramId,
    });

    const first = await service.create(actorResult.data, "student", {
      nim: "042111001",
      name: "Pertama",
      cohortYear: 2025,
      programId: seededProgramId,
    });

    expect(second.ok).toBe(true);
    expect(first.ok).toBe(true);

    const listed = await service.list(actorResult.data, "student");

    expect(listed).toMatchObject({
      ok: true,
      data: {
        total: 2,
        items: [
          expect.objectContaining({ nim: "042111001", name: "Pertama" }),
          expect.objectContaining({ nim: "042111002", name: "Before" }),
        ],
      },
    });

    if (!second.ok) return;

    const updated = await service.update(actorResult.data, "student", second.data.id, {
      name: "After",
      email: "after@fkg.ac.id",
    });

    expect(updated).toMatchObject({
      ok: true,
      data: { id: second.data.id, name: "After", email: "after@fkg.ac.id" },
    });

    const fetched = await service.get(actorResult.data, "student", second.data.id);

    expect(fetched).toMatchObject({
      ok: true,
      data: { id: second.data.id, name: "After", email: "after@fkg.ac.id" },
    });

    const cleared = await service.update(actorResult.data, "student", second.data.id, {
      email: null,
    });

    expect(cleared).toMatchObject({
      ok: true,
      data: { id: second.data.id, name: "After", email: null },
    });
  });

  it("rejects invalid student edits with VALIDATION_ERROR while preserving stored data", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const service = createMasterDataService(new MemoryMasterDataRepository());

    const created = await service.create(actorResult.data, "student", {
      nim: "042111009",
      name: "Nama Awal",
      cohortYear: 2026,
      programId: seededProgramId,
    });

    expect(created.ok).toBe(true);

    if (!created.ok) return;

    const result = await service.update(actorResult.data, "student", created.data.id, {
      name: "",
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    expect(await service.get(actorResult.data, "student", created.data.id)).toMatchObject({
      ok: true,
      data: { id: created.data.id, name: "Nama Awal" },
    });
  });

  it("AC-MD-004.02 rejects duplicate NIM student edits with CONFLICT and preserves the original NIM", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const service = createMasterDataService(new MemoryMasterDataRepository());

    const first = await service.create(actorResult.data, "student", {
      nim: "00000001",
      name: "Pertama",
      cohortYear: 2026,
      programId: seededProgramId,
    });

    const second = await service.create(actorResult.data, "student", {
      nim: "00000002",
      name: "Kedua",
      cohortYear: 2026,
      programId: seededProgramId,
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    if (!second.ok) return;

    const conflict = await service.update(actorResult.data, "student", second.data.id, {
      nim: "00000001",
    });

    expect(conflict).toEqual({
      ok: false,
      error: {
        code: "CONFLICT",
        message: "NIM harus unik. Gunakan NIM yang belum terdaftar.",
      },
    });
    expect(await service.get(actorResult.data, "student", second.data.id)).toMatchObject({
      ok: true,
      data: { id: second.data.id, nim: "00000002" },
    });

    const selfUpdate = await service.update(actorResult.data, "student", second.data.id, {
      nim: "00000002",
      name: "Kedua Diperbarui",
    });

    expect(selfUpdate).toMatchObject({
      ok: true,
      data: { id: second.data.id, nim: "00000002", name: "Kedua Diperbarui" },
    });
  });
});
