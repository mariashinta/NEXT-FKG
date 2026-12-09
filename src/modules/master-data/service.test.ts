import { beforeEach, describe, expect, it } from "vitest";
import { MemoryIdentityRepository } from "@/modules/identity";
import { createIdentityService } from "@/modules/identity";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createMasterDataService } from "./service";
import { MemoryMasterDataRepository } from "./memory-repository";
import type { MasterEntity } from "./types";

const fixtures = createFixtureLoader<{ entity: MasterEntity; id: string }>({
  entity: "program",
  id: "68cc047d-0864-4207-a41b-1674139a1fac",
});

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

const masterData = createMasterDataService(new MemoryMasterDataRepository());

describe("master-data service scaffold", () => {
  beforeEach(() => fixtures.reset());

  it("returns a contract-shaped program DTO", async () => {
    const input = fixtures.load();

    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await masterData.get(actorResult.data, input.entity, input.id);

    expect(result).toMatchObject({ ok: true, data: { code: "S2-MIKG", level: "S2" } });
  });

  it("AC-MD-002.01 creates a semester with the selected initial status", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const result = await masterData.create(actorResult.data, "semester", {
      startYear: 2031,
      endYear: 2032,
      term: "Genap",
      active: false,
    });

    expect(result).toMatchObject({
      ok: true,
      data: { startYear: 2031, endYear: 2032, term: "Genap", active: false },
    });
  });

  it("AC-MD-003.01 creates and lists a course without an SKS field", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const created = await masterData.create(actorResult.data, "course", {
      code: "S2-TEST-601",
      name: "Metode Penelitian Uji",
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
    });

    const listed = await masterData.list(actorResult.data, "course", { search: "S2-TEST-601" });

    const options = await masterData.classCreationOptions(actorResult.data, {
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
    });

    expect(created).toMatchObject({
      ok: true,
      data: {
        code: "S2-TEST-601",
        name: "Metode Penelitian Uji",
        programId: "68cc047d-0864-4207-a41b-1674139a1fac",
      },
    });
    expect(listed).toMatchObject({
      ok: true,
      data: { items: [expect.objectContaining({ code: "S2-TEST-601" })] },
    });
    expect(options).toMatchObject({
      ok: true,
      data: { courses: [expect.objectContaining({ code: "S2-TEST-601" })] },
    });

    if (!created.ok) return;

    expect(created.data).not.toHaveProperty("sks");

    await masterData.remove(actorResult.data, "course", created.data.id);
  });

  it("AC-MD-002.02 activates the selected semester", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const repository = new MemoryMasterDataRepository();
    const service = createMasterDataService(repository);

    const created = await service.create(actorResult.data, "semester", {
      startYear: 2031,
      endYear: 2032,
      term: "Genap",
      active: false,
    });

    expect(created.ok).toBe(true);

    if (!created.ok) return;

    const activated = await service.setSemesterActive(actorResult.data, created.data.id, true);

    expect(activated).toMatchObject({
      ok: true,
      data: { id: created.data.id, active: true },
    });
  });

  it("AC-MD-002.03 keeps both semesters active and returns them in contract order", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const service = createMasterDataService(new MemoryMasterDataRepository());

    const first = await service.create(actorResult.data, "semester", {
      startYear: 2030,
      endYear: 2031,
      term: "Ganjil",
      active: true,
    });

    const second = await service.create(actorResult.data, "semester", {
      startYear: 2031,
      endYear: 2032,
      term: "Genap",
      active: false,
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    if (!first.ok || !second.ok) return;

    const activated = await service.setSemesterActive(actorResult.data, second.data.id, true);
    const activeSemesters = await service.activeSemesters(actorResult.data);

    expect(activated).toMatchObject({ ok: true, data: { id: second.data.id, active: true } });
    expect(activeSemesters).toMatchObject({
      ok: true,
      data: [
        { id: second.data.id, startYear: 2031, active: true },
        { id: first.data.id, startYear: 2030, active: true },
      ],
    });
  });

  it("AC-DASH-001.01 AC-DASH-001.02 counts all programs and only active students via dashboardCounts", async () => {
    if (!actorResult.ok) {
      throw new Error("Scaffold identity fixture must be available.");
    }

    const service = createMasterDataService(new MemoryMasterDataRepository());

    expect(await service.dashboardCounts(actorResult.data)).toEqual({
      ok: true,
      data: { programCount: 0, activeStudentCount: 0 },
    });

    await service.create(actorResult.data, "program", {
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
      defaultCapacity: 30,
    });
    await service.create(actorResult.data, "program", {
      code: "PPDGS-KONS",
      name: "Konservasi Gigi",
      level: "PPDGS",
      defaultCapacity: 15,
    });
    await service.create(actorResult.data, "student", {
      nim: "042111001",
      name: "Mahasiswa Aktif",
      cohortYear: 2026,
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
      status: "aktif",
    });
    await service.create(actorResult.data, "student", {
      nim: "042111002",
      name: "Mahasiswa Cuti",
      cohortYear: 2026,
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
      status: "cuti",
    });
    await service.create(actorResult.data, "student", {
      nim: "042111003",
      name: "Mahasiswa Lulus",
      cohortYear: 2026,
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
      status: "lulus",
    });
    await service.create(actorResult.data, "student", {
      nim: "042111004",
      name: "Mahasiswa Undur Diri",
      cohortYear: 2026,
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
      status: "mengundurkan_diri",
    });

    expect(await service.dashboardCounts(actorResult.data)).toEqual({
      ok: true,
      data: { programCount: 2, activeStudentCount: 1 },
    });
  });
});
