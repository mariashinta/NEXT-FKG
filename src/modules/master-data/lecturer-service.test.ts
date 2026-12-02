import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { LecturerRepositoryError } from "./lecturer-repository";
import type { LecturerRepository } from "./lecturer-repository";
import { createLecturerService } from "./lecturer-service";
import { lecturerInputSchema } from "./schemas";

function createFailingService(cause: Error) {
  async function fail(): Promise<never> {
    throw cause;
  }

  const repository: LecturerRepository = {
    list: fail,
    listSummary: fail,
    eligibleLecturers: fail,
    get: fail,
    create: fail,
    update: fail,
    remove: fail,
  };

  return createLecturerService(repository);
}

describe("Dosen input", () => {
  it("AC-MD-006.01 defaults a new lecturer to active", () => {
    const result = lecturerInputSchema.parse({
      nip: "197406121999031001",
      name: "Dr. Siti Rahmawati",
      department: "Konservasi Gigi",
    });

    expect(result).toMatchObject({
      nip: "197406121999031001",
      name: "Dr. Siti Rahmawati",
      department: "Konservasi Gigi",
      active: true,
    });
  });

  it("AC-MD-006.01 rejects lecturer names shorter than two trimmed characters", async () => {
    const service = createFailingService(new Error("repository should not be called"));

    const result = await service.create(scaffoldAdministrator, {
      nip: "197406121999031001",
      name: " A ",
      department: "Konservasi Gigi",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "name" })]),
      },
    });
  });

  it("AC-MD-006.02 rejects an invalid NIP before calling the repository", async () => {
    const service = createFailingService(new Error("repository should not be called"));

    const result = await service.create(scaffoldAdministrator, {
      nip: "1234",
      name: "Dosen Uji",
      department: "Konservasi Gigi",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "nip" })]),
      },
    });
  });

  it("AC-MD-006.02 explains that a duplicate NIP must be unique", async () => {
    const service = createFailingService(new LecturerRepositoryError("CONFLICT"));

    const result = await service.create(scaffoldAdministrator, {
      nip: "197406121999031001",
      name: "Dosen Uji",
      department: "Konservasi Gigi",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "CONFLICT",
        message: "NIP sudah digunakan dosen lain. NIP harus unik.",
      },
    });
  });

  it("AC-MD-006.03 rejects an empty update patch", async () => {
    const service = createFailingService(new Error("repository should not be called"));

    const result = await service.update(
      scaffoldAdministrator,
      "68cc047d-0864-4207-a41b-1674139a1fac",
      {},
    );

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "changes" })]),
      },
    });
  });

  it.each([
    { code: "NOT_FOUND", message: "Dosen tidak ditemukan." },
    { code: "INTERNAL_ERROR", message: "Data dosen belum dapat diproses. Coba lagi." },
  ] as const)("maps repository $code to a safe response", async ({ code, message }) => {
    const service = createFailingService(new LecturerRepositoryError(code));
    const result = await service.get(scaffoldAdministrator, "68cc047d-0864-4207-a41b-1674139a1fac");

    expect(result).toMatchObject({ ok: false, error: { code, message } });
  });

  it("does not expose unexpected repository failure details", async () => {
    const service = createFailingService(new Error("database password leaked"));
    const result = await service.get(scaffoldAdministrator, "68cc047d-0864-4207-a41b-1674139a1fac");

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Data dosen belum dapat diproses. Coba lagi.",
      },
    });
    expect(JSON.stringify(result)).not.toContain("database password leaked");
  });
});
