import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { MemoryClassesRepository } from "./memory-repository";
import { classRecordMock } from "./mocks";
import { ClassesRepositoryError } from "./repository";
import { createClassesService } from "./service";
import type { ClassesRepository, ClassRecord } from "./types";

const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const courseId = "aa344fb4-90e4-45c8-b458-70366c8e9182";
const firstActiveSemesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
const secondActiveSemesterId = "21111111-1111-4111-8111-111111111111";
const inactiveSemesterId = "31111111-1111-4111-8111-111111111111";

function seededClass(id: string, semesterId: string): ClassRecord {
  return {
    ...classRecordMock,
    id,
    semesterId,
    programId,
    courseId,
  };
}

describe("countClassesInActiveSemesters", () => {
  it("AC-DASH-001.01 AC-DASH-001.02 counts classes across all active semesters and excludes inactive semesters", async () => {
    const emptyService = createClassesService(new MemoryClassesRepository());

    await expect(
      emptyService.countClassesInActiveSemesters(scaffoldAdministrator),
    ).resolves.toEqual({ ok: true, data: 0 });

    const populatedService = createClassesService(
      new MemoryClassesRepository({
        programs: [{ id: programId, code: "S2-MIKG", level: "S2" }],
        semesters: [
          { id: firstActiveSemesterId, active: true },
          { id: secondActiveSemesterId, active: true },
          { id: inactiveSemesterId, active: false },
        ],
        courses: [{ id: courseId, programId }],
        classes: [
          seededClass("00000000-0000-4000-8000-000000000001", firstActiveSemesterId),
          seededClass("00000000-0000-4000-8000-000000000002", firstActiveSemesterId),
          seededClass("00000000-0000-4000-8000-000000000003", secondActiveSemesterId),
          seededClass("00000000-0000-4000-8000-000000000004", inactiveSemesterId),
        ],
      }),
    );

    await expect(
      populatedService.countClassesInActiveSemesters(scaffoldAdministrator),
    ).resolves.toEqual({ ok: true, data: 3 });
  });

  it("AC-DASH-001.03 maps dependency and unexpected failures safely", async () => {
    const baseRepository = new MemoryClassesRepository();

    const unavailableRepository: ClassesRepository = {
      ...baseRepository,
      createClass: baseRepository.createClass.bind(baseRepository),
      updateClassInfo: baseRepository.updateClassInfo.bind(baseRepository),
      listClasses: baseRepository.listClasses.bind(baseRepository),
      listClassPickerOptions: baseRepository.listClassPickerOptions.bind(baseRepository),
      listActiveSemesterClasses: baseRepository.listActiveSemesterClasses.bind(baseRepository),
      getClassContext: baseRepository.getClassContext.bind(baseRepository),
      getClassDocumentSnapshot: baseRepository.getClassDocumentSnapshot.bind(baseRepository),
      setPjmk: baseRepository.setPjmk.bind(baseRepository),
      addLecturers: baseRepository.addLecturers.bind(baseRepository),
      removeAssignment: baseRepository.removeAssignment.bind(baseRepository),
      listActiveRoster: baseRepository.listActiveRoster.bind(baseRepository),
      lockRosterForGradeWrite: baseRepository.lockRosterForGradeWrite.bind(baseRepository),
      addStudents: baseRepository.addStudents.bind(baseRepository),
      removeStudent: baseRepository.removeStudent.bind(baseRepository),
      async countClassesInActiveSemesters() {
        throw new ClassesRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    };

    const result =
      await createClassesService(unavailableRepository).countClassesInActiveSemesters(
        scaffoldAdministrator,
      );

    expect(result).toEqual({
      ok: false,
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Data kelas belum dapat dimuat. Coba lagi.",
      },
    });

    const negativeCountRepository: ClassesRepository = {
      ...unavailableRepository,
      async countClassesInActiveSemesters() {
        return -1;
      },
    };

    await expect(
      createClassesService(negativeCountRepository).countClassesInActiveSemesters(
        scaffoldAdministrator,
      ),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Data kelas belum dapat diproses. Coba lagi.",
      },
    });
  });
});
