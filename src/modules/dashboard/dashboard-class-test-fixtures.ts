import { MemoryArchiveRepository } from "@/modules/archive";
import { classRecordMock, MemoryClassesRepository } from "@/modules/classes";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import {
  activeGanjilSemester,
  activeGenapSemester,
  courseKons,
  courseMikg,
  inactiveSemester,
  makeArchiveClass,
  makeArchiveEntry,
  programPpdgs,
  programS2,
} from "./dashboard-test-fixtures";

export const classGanjilNewestId = "40000000-0000-4000-8000-000000000101";
export const classGanjilOlderId = "40000000-0000-4000-8000-000000000102";
export const classGenapNewestId = "40000000-0000-4000-8000-000000000103";
export const classGenapOlderId = "40000000-0000-4000-8000-000000000104";
export const classInactiveId = "40000000-0000-4000-8000-000000000105";

export const dashboardPjmk = {
  id: "90000000-0000-4000-8000-000000000001",
  nip: "198001012006041001",
  name: "drg. Maya Putri",
  department: "Konservasi Gigi",
};

function classRecord(
  id: string,
  name: string,
  semesterId: string,
  programId: string,
  courseId: string,
) {
  return {
    ...classRecordMock,
    id,
    name,
    semesterId,
    programId,
    courseId,
  };
}

export function createSeededDashboardRepositories() {
  const masterData = new MemoryMasterDataRepository({
    programs: [programS2, programPpdgs],
    semesters: [activeGanjilSemester, activeGenapSemester, inactiveSemester],
  });

  const classes = new MemoryClassesRepository({
    programs: [programS2, programPpdgs],
    semesters: [activeGanjilSemester, activeGenapSemester, inactiveSemester],
    courses: [courseMikg, courseKons],
    classes: [
      classRecord(
        classGanjilNewestId,
        "S2 - MIKG - 2026",
        activeGanjilSemester.id,
        programS2.id,
        courseMikg.id,
      ),
      classRecord(
        classGanjilOlderId,
        "S2 - MIKG - 2025",
        activeGanjilSemester.id,
        programS2.id,
        courseMikg.id,
      ),
      classRecord(
        classGenapNewestId,
        "PPDGS - KONS - 2026",
        activeGenapSemester.id,
        programPpdgs.id,
        courseKons.id,
      ),
      classRecord(
        classGenapOlderId,
        "PPDGS - KONS - 2025",
        activeGenapSemester.id,
        programPpdgs.id,
        courseKons.id,
      ),
      classRecord(
        classInactiveId,
        "AA - INACTIVE - 2024",
        inactiveSemester.id,
        programS2.id,
        courseMikg.id,
      ),
    ],
    lecturers: [{ ...dashboardPjmk, active: true }],
    assignments: [
      {
        classId: classGanjilOlderId,
        assignmentId: "90000000-0000-4000-8000-000000000011",
        role: "pjmk",
        lecturer: dashboardPjmk,
      },
    ],
    rosterMemberships: [
      {
        classId: classGanjilOlderId,
        studentId: "91000000-0000-4000-8000-000000000001",
        active: true,
      },
      {
        classId: classGanjilOlderId,
        studentId: "91000000-0000-4000-8000-000000000002",
        active: true,
      },
      {
        classId: classGanjilOlderId,
        studentId: "91000000-0000-4000-8000-000000000003",
        active: false,
      },
    ],
  });

  const archive = new MemoryArchiveRepository({
    classes: [
      makeArchiveClass(classGanjilNewestId, activeGanjilSemester, programS2, courseMikg),
      makeArchiveClass(classGanjilOlderId, activeGanjilSemester, programS2, courseMikg),
      makeArchiveClass(classGenapNewestId, activeGenapSemester, programPpdgs, courseKons),
      makeArchiveClass(classGenapOlderId, activeGenapSemester, programPpdgs, courseKons),
    ],
    entries: [
      makeArchiveEntry(
        "60000000-0000-4000-8000-000000000101",
        classGanjilOlderId,
        "dhk",
        "2026-12-01T08:00:00Z",
      ),
      makeArchiveEntry(
        "60000000-0000-4000-8000-000000000102",
        classGenapNewestId,
        "dhk",
        "2026-12-02T08:00:00Z",
      ),
      makeArchiveEntry(
        "60000000-0000-4000-8000-000000000103",
        classGenapNewestId,
        "dhun",
        "2026-12-03T08:00:00Z",
      ),
    ],
  });

  return { masterData, classes, archive };
}
