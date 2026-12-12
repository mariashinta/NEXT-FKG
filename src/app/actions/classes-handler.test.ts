import { describe, expect, it } from "vitest";
import { MemoryClassesRepository, classRecordMock, createClassesService } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import type { CourseService, StudentService } from "@/modules/master-data";
import { failure, success, type Result } from "@/modules/shared";
import { createClassActionHandlers } from "./classes-handler";

const classId = classRecordMock.id;
const studentId = "50000000-0000-4000-8000-000000000001";
const pjmkId = "40000000-0000-4000-8000-000000000001";
const pengampuId = "40000000-0000-4000-8000-000000000002";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function createTestHarness(identity: Result<Administrator> = success(admin)) {
  const revalidatedPaths: string[] = [];

  const classesService = createClassesService(
    new MemoryClassesRepository({
      classes: [classRecordMock],
      students: [{ id: studentId, nim: "042111001", name: "Sarah Amanda" }],
      lecturers: [
        {
          id: pjmkId,
          nip: "19800001",
          name: "drg. R. Aditya, Sp.KG",
          department: "Konservasi",
          active: true,
        },
        {
          id: pengampuId,
          nip: "19800002",
          name: "drg. Maya Putri, Sp.KG",
          department: "Konservasi",
          active: true,
        },
      ],
    }),
  );

  const courseService: Pick<CourseService, "classCreationOptions"> = {
    async classCreationOptions() {
      return success({ programs: [], courses: [], semesters: [] });
    },
  };

  const studentService: Pick<StudentService, "eligibleStudents"> = {
    async eligibleStudents(_actor, filters) {
      return success({
        items: [],
        total: 0,
        page: filters.page ?? 1,
        limit: filters.limit ?? 25,
      });
    },
  };

  const handlers = createClassActionHandlers({
    async requireAdministrator() {
      return identity;
    },
    classesService,
    courseService,
    studentService,
    revalidatePath(path) {
      revalidatedPaths.push(path);
    },
  });

  return { handlers, revalidatedPaths };
}

describe("class action handlers", () => {
  it("SEC-01 refuses unauthenticated callers without calling services or revalidating", async () => {
    const unauthorized = failure<Administrator>("UNAUTHENTICATED", "Sesi tidak sah.");
    const harness = createTestHarness(unauthorized);

    const addResult = await harness.handlers.addClassStudents(classId, [studentId]);
    const pjmkResult = await harness.handlers.setClassPjmk(classId, pjmkId);

    expect(addResult).toEqual(unauthorized);
    expect(pjmkResult).toEqual(unauthorized);
    expect(harness.revalidatedPaths).toEqual([]);
  });

  it("AC-UI-001.04 refuses unauthenticated picker reads without calling the service", async () => {
    const unauthorized = failure<Administrator>("UNAUTHENTICATED", "Sesi tidak sah.");
    const harness = createTestHarness(unauthorized);

    const result = await harness.handlers.listClassPickerOptions({
      semesterId: classRecordMock.semesterId,
    });

    expect(result).toEqual(unauthorized);
  });

  it("AC-UI-001.04 returns picker classes and filter options for an administrator", async () => {
    const harness = createTestHarness();

    const result = await harness.handlers.listClassPickerOptions({
      semesterId: classRecordMock.semesterId,
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        classes: { items: [expect.objectContaining({ id: classRecordMock.id })] },
        programs: [expect.objectContaining({ id: classRecordMock.programId })],
        courses: [expect.objectContaining({ id: classRecordMock.courseId })],
      },
    });
  });

  it("AC-KL-002.04 AC-KL-003.05 AC-OP-002.03 revalidates class detail, DHK, DHUN, and grade tabs when roster or assignments change", async () => {
    const harness = createTestHarness();

    const expectedPaths = [
      "/kelas",
      `/kelas/${classId}`,
      `/kelas/${classId}/dhk`,
      `/kelas/${classId}/dhu`,
      `/kelas/${classId}/nilai`,
    ];

    const enrolled = await harness.handlers.addClassStudents(classId, [studentId]);
    expect(enrolled.ok).toBe(true);
    expect(harness.revalidatedPaths).toEqual(expectedPaths);

    harness.revalidatedPaths.length = 0;

    const assignedPengampu = await harness.handlers.addClassLecturers(classId, [pengampuId]);

    if (!assignedPengampu.ok) throw new Error(assignedPengampu.error.message);
    expect(harness.revalidatedPaths).toEqual(expectedPaths);

    const assignmentId = assignedPengampu.data.lecturers[0]?.assignmentId;

    if (!assignmentId) throw new Error("Expected Pengampu assignmentId.");
    harness.revalidatedPaths.length = 0;

    const assignedPjmk = await harness.handlers.setClassPjmk(classId, pjmkId);
    expect(assignedPjmk.ok).toBe(true);
    expect(harness.revalidatedPaths).toEqual(expectedPaths);

    harness.revalidatedPaths.length = 0;

    const removedAssignment = await harness.handlers.removeClassAssignment(classId, assignmentId);
    expect(removedAssignment.ok).toBe(true);
    expect(harness.revalidatedPaths).toEqual(expectedPaths);

    harness.revalidatedPaths.length = 0;

    const removedStudent = await harness.handlers.removeClassStudent(classId, studentId);
    expect(removedStudent.ok).toBe(true);
    expect(harness.revalidatedPaths).toEqual(expectedPaths);
  });

  it("AC-KL-002.04 skips revalidation when a class mutation fails", async () => {
    const harness = createTestHarness();

    const missingResult = await harness.handlers.addClassStudents(
      "00000000-0000-4000-8000-000000000099",
      [studentId],
    );

    expect(missingResult).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(harness.revalidatedPaths).toEqual([]);
  });
});
