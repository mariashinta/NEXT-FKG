import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import type { Administrator } from "@/modules/identity";
import { classesDataService } from "@/server/classes";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelasMahasiswa, mahasiswa } from "@/server/db/schema";
import { createClassesInfoFixture, removeClassesInfoFixture } from "./classes-info-fixtures";
import type { ClassesInfoFixture } from "./classes-info-fixtures";

export type ClassesRosterFixture = {
  info: ClassesInfoFixture;
  classId: string;
  programId: string;
  otherProgramId: string;
  cohortYear: number;
  eligibleStudents: [{ id: string; nim: string }, { id: string; nim: string }];
  otherProgramStudentId: string;
  otherCohortStudentId: string;
};

export async function createClassesRosterFixture(
  administrator: Administrator,
): Promise<ClassesRosterFixture> {
  const info = await createClassesInfoFixture(administrator);
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const cohortYear = new Date().getFullYear();

  const classResult = await classesDataService.createClass(administrator, {
    semesterId: info.activeSemesterId,
    programId: info.programId,
    courseId: info.courseId,
    cohortYear,
  });

  if (!classResult.ok) {
    await removeClassesInfoFixture(administrator, info, []);
    throw new Error(classResult.error.message);
  }

  const students = [
    {
      id: randomUUID(),
      nim: `TDD${suffix}01`,
      programId: info.programId,
      cohortYear,
      status: "aktif" as const,
    },
    {
      id: randomUUID(),
      nim: `TDD${suffix}02`,
      programId: info.programId,
      cohortYear,
      status: "cuti" as const,
    },
    {
      id: randomUUID(),
      nim: `TDD${suffix}03`,
      programId: info.otherProgramId,
      cohortYear,
      status: "aktif" as const,
    },
    {
      id: randomUUID(),
      nim: `TDD${suffix}04`,
      programId: info.programId,
      cohortYear: cohortYear - 1,
      status: "aktif" as const,
    },
  ];

  try {
    await withIdentityRlsContext(administrator.id, async (transaction) => {
      await transaction.insert(mahasiswa).values(
        students.map((student, index) => ({
          id: student.id,
          nim: student.nim,
          nama: `Mahasiswa Roster ${index + 1}`,
          angkatan: student.cohortYear,
          programStudiId: student.programId,
          status: student.status,
        })),
      );
    });

    return {
      info,
      classId: classResult.data.id,
      programId: info.programId,
      otherProgramId: info.otherProgramId,
      cohortYear,
      eligibleStudents: [students[0], students[1]],
      otherProgramStudentId: students[2].id,
      otherCohortStudentId: students[3].id,
    };
  } catch (error) {
    await removeClassesInfoFixture(administrator, info, [classResult.data.id]);
    throw error;
  }
}

export async function removeClassesRosterFixture(
  administrator: Administrator,
  fixture: ClassesRosterFixture,
): Promise<void> {
  const studentIds = [
    ...fixture.eligibleStudents.map((student) => student.id),
    fixture.otherProgramStudentId,
    fixture.otherCohortStudentId,
  ];

  await withIdentityRlsContext(administrator.id, async (transaction) => {
    await transaction.delete(kelasMahasiswa).where(eq(kelasMahasiswa.kelasId, fixture.classId));
    await transaction.delete(mahasiswa).where(inArray(mahasiswa.id, studentIds));
  });

  await removeClassesInfoFixture(administrator, fixture.info, [fixture.classId]);
}
