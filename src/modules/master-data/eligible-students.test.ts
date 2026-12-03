import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { createStudentService } from "./student-service";
import type { StudentRepository } from "./student-repository";
import type { EligibleStudentFilters, Page, StudentDto, UUID } from "./types";

const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const excludedStudentId = "19840597-731b-4ed2-b025-34e449ae334a";

const eligibleStudent: StudentDto = {
  id: "8a2714aa-a49b-46eb-a7fd-1220aeaf8a64",
  nim: "042111001",
  name: "Ayu Mahasiswa",
  cohortYear: 2026,
  programId,
  status: "cuti",
  email: null,
  phone: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function createService() {
  let receivedActorId: UUID | undefined;
  let receivedFilters: EligibleStudentFilters | undefined;
  const page: Page<StudentDto> = { items: [eligibleStudent], page: 1, limit: 25, total: 1 };

  const repository: StudentRepository = {
    list: async () => page,
    get: async () => eligibleStudent,
    create: async () => eligibleStudent,
    update: async () => eligibleStudent,
    remove: async () => ({ id: eligibleStudent.id }),
    eligibleStudents: async (actorId, filters) => {
      receivedActorId = actorId;
      receivedFilters = filters;

      return page;
    },
  };

  return {
    service: createStudentService(repository),
    read: () => ({ receivedActorId, receivedFilters }),
  };
}

describe("eligible students service", () => {
  it("AC-KL-002.01 filters by program and cohort while excluding active roster IDs", async () => {
    const { service, read } = createService();

    const result = await service.eligibleStudents(scaffoldAdministrator, {
      programId,
      cohortYear: 2026,
      excludedStudentIds: [excludedStudentId],
    });

    expect(result).toMatchObject({
      ok: true,
      data: { items: [{ id: eligibleStudent.id, programId, cohortYear: 2026 }], total: 1 },
    });
    expect(read()).toEqual({
      receivedActorId: scaffoldAdministrator.id,
      receivedFilters: {
        programId,
        cohortYear: 2026,
        excludedStudentIds: [excludedStudentId],
        page: 1,
        limit: 25,
      },
    });
  });

  it("AC-KL-002.01 rejects invalid filters before reading the repository", async () => {
    const { service, read } = createService();

    const result = await service.eligibleStudents(scaffoldAdministrator, {
      programId: "invalid",
      cohortYear: 2026.5,
      excludedStudentIds: [excludedStudentId],
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([
          expect.objectContaining({ field: "programId" }),
          expect.objectContaining({ field: "cohortYear" }),
        ]),
      },
    });
    expect(read().receivedFilters).toBeUndefined();
  });
});
