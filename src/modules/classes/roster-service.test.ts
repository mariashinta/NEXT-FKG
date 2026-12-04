import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { MemoryClassesRepository } from "./memory-repository";
import { createClassesService } from "./service";
import { classRecordMock } from "./mocks";
import type { MemoryRosterMembership } from "./memory-read-repository";

const classId = classRecordMock.id;
const firstStudentId = "19840597-731b-4ed2-b025-34e449ae334a";
const secondStudentId = "8a2714aa-a49b-46eb-a7fd-1220aeaf8a64";
const thirdStudentId = "c2196996-9e11-4bcf-a539-83e7cc0fa3e7";

const students = [
  { id: firstStudentId, nim: "042111002", name: "Budi Mahasiswa" },
  { id: secondStudentId, nim: "042111001", name: "Ayu Mahasiswa" },
  { id: thirdStudentId, nim: "042111003", name: "Citra Mahasiswa" },
];

function createService(rosterMemberships: MemoryRosterMembership[] = []) {
  const repository = new MemoryClassesRepository({
    classes: [classRecordMock],
    students,
    rosterMemberships,
  });

  return createClassesService(repository);
}

describe("class roster service", () => {
  it("AC-KL-002.01 adds selected students and updates the class count", async () => {
    const service = createService();

    const added = await service.addStudents(scaffoldAdministrator, classId, [
      firstStudentId,
      secondStudentId,
    ]);

    const classes = await service.listClasses(scaffoldAdministrator);

    expect(added).toMatchObject({
      ok: true,
      data: {
        classId,
        rosterVersion: 1,
        students: [
          { studentId: secondStudentId, nim: "042111001", name: "Ayu Mahasiswa" },
          { studentId: firstStudentId, nim: "042111002", name: "Budi Mahasiswa" },
        ],
      },
    });
    expect(classes).toMatchObject({
      ok: true,
      data: { items: [expect.objectContaining({ id: classId, activeStudentCount: 2 })] },
    });
  });

  it("AC-KL-002.02 rejects an active duplicate without adding other selected students", async () => {
    const service = createService([{ classId, studentId: firstStudentId, active: true }]);

    const result = await service.addStudents(scaffoldAdministrator, classId, [
      firstStudentId,
      secondStudentId,
    ]);

    const roster = await service.listActiveRoster(scaffoldAdministrator, classId);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "STUDENT_ALREADY_ENROLLED" },
    });
    expect(roster).toMatchObject({
      ok: true,
      data: { rosterVersion: 0, students: [{ studentId: firstStudentId }] },
    });
  });

  it("AC-KL-002.03 removes an active member and refreshes the roster count", async () => {
    const service = createService([
      { classId, studentId: firstStudentId, active: true },
      { classId, studentId: secondStudentId, active: true },
    ]);

    const removed = await service.removeStudent(scaffoldAdministrator, classId, firstStudentId);
    const classes = await service.listClasses(scaffoldAdministrator);

    expect(removed).toMatchObject({
      ok: true,
      data: {
        classId,
        rosterVersion: 1,
        students: [{ studentId: secondStudentId, nim: "042111001" }],
      },
    });
    expect(classes).toMatchObject({
      ok: true,
      data: { items: [expect.objectContaining({ id: classId, activeStudentCount: 1 })] },
    });
  });

  it("AC-KL-002.04 reads one roster snapshot and exposes its locked version", async () => {
    const service = createService([
      { classId, studentId: firstStudentId, active: true },
      { classId, studentId: thirdStudentId, active: false },
    ]);

    const roster = await service.listActiveRoster(scaffoldAdministrator, classId);

    const snapshot = await service.lockRosterForGradeWrite(scaffoldAdministrator, classId, {
      id: "grade-write",
    });

    expect(roster).toMatchObject({
      ok: true,
      data: {
        rosterVersion: 0,
        students: [{ studentId: firstStudentId, nim: "042111002" }],
      },
    });
    expect(snapshot).toMatchObject({
      ok: true,
      data: { rosterVersion: 0, studentIds: [firstStudentId] },
    });
  });

  it("AC-KL-002.04 increments roster version once for a reactivated membership", async () => {
    const service = createService([{ classId, studentId: firstStudentId, active: false }]);

    const reactivated = await service.addStudents(scaffoldAdministrator, classId, [firstStudentId]);

    expect(reactivated).toMatchObject({
      ok: true,
      data: { rosterVersion: 1, students: [{ studentId: firstStudentId }] },
    });
  });

  it("AC-KL-002.02 rejects malformed or repeated selections before any roster change", async () => {
    const service = createService();

    const empty = await service.addStudents(scaffoldAdministrator, classId, []);

    const repeated = await service.addStudents(scaffoldAdministrator, classId, [
      firstStudentId,
      firstStudentId.toUpperCase(),
    ]);

    const malformed = await service.addStudents(scaffoldAdministrator, classId, ["not-a-uuid"]);
    const roster = await service.listActiveRoster(scaffoldAdministrator, classId);

    expect(empty).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(repeated).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(malformed).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(roster).toMatchObject({ ok: true, data: { rosterVersion: 0, students: [] } });
  });

  it("AC-KL-002.03 reports missing classes and members without changing the roster", async () => {
    const service = createService();
    const missingClass = await service.listActiveRoster(scaffoldAdministrator, thirdStudentId);

    const missingMember = await service.removeStudent(
      scaffoldAdministrator,
      classId,
      firstStudentId,
    );

    expect(missingClass).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(missingMember).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });
});
