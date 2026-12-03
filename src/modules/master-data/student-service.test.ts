import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { StudentRepositoryError } from "./student-repository";
import type { StudentRepository } from "./student-repository";
import { createStudentService } from "./student-service";

function createFailingService(cause: Error) {
  async function fail(): Promise<never> {
    throw cause;
  }

  const repository: StudentRepository = {
    list: fail,
    eligibleStudents: fail,
    get: fail,
    create: fail,
    update: fail,
    remove: fail,
  };

  return createStudentService(repository);
}

describe("Mahasiswa service", () => {
  it("AC-MD-004.02 explains a duplicate NIM conflict on create", async () => {
    const service = createFailingService(new StudentRepositoryError("CONFLICT"));

    const result = await service.create(scaffoldAdministrator, {
      nim: "20260001",
      name: "Mahasiswa Uji",
      cohortYear: 2026,
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "CONFLICT",
        message: "NIM harus unik. Gunakan NIM yang belum terdaftar.",
      },
    });
  });

  it("AC-MD-004.01 rejects a malformed NIM before repository access", async () => {
    const service = createFailingService(new StudentRepositoryError("CONFLICT"));

    const result = await service.create(scaffoldAdministrator, {
      nim: "2026-0001",
      name: "Mahasiswa Uji",
      cohortYear: 2026,
      programId: "68cc047d-0864-4207-a41b-1674139a1fac",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "nim" })]),
      },
    });
  });

  it("AC-MD-004.02 explains a duplicate NIM conflict on update", async () => {
    const service = createFailingService(new StudentRepositoryError("CONFLICT"));

    const result = await service.update(
      scaffoldAdministrator,
      "68cc047d-0864-4207-a41b-1674139a1fac",
      { nim: "20260001" },
    );

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "CONFLICT",
        message: "NIM harus unik. Gunakan NIM yang belum terdaftar.",
      },
    });
  });
});
