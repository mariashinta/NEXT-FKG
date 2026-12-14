import {
  MemoryClassesRepository,
  classContextMock,
  classRecordMock,
  createClassesService,
} from "@/modules/classes";
import type { ClassesService } from "@/modules/classes";
import { MemoryGradesRepository, createGradesService } from "@/modules/grades";
import type { StoredGrade } from "@/modules/grades";
import type { GradesService } from "@/modules/grades";
import { scaffoldAdministrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import { MemoryOperationalDocumentsRepository } from "./memory-repository";
import { createOperationalDocumentsService } from "./service";
import type { GradedDocumentSnapshotReader, OperationalDocumentsRepository } from "./types";

export const dhunClassId = classRecordMock.id;
export const firstStudentId = "50000000-0000-4000-8000-000000000001";
export const secondStudentId = "50000000-0000-4000-8000-000000000002";
export const thirdStudentId = "50000000-0000-4000-8000-000000000003";
export const pjmkLecturerId = "40000000-0000-4000-8000-000000000001";
export const firstPengampuId = "40000000-0000-4000-8000-000000000002";
export const secondPengampuId = "40000000-0000-4000-8000-000000000003";

const lecturers = [
  {
    id: pjmkLecturerId,
    nip: "19800001",
    name: "drg. R. Aditya, Sp.KG",
    department: "Konservasi",
    active: true,
  },
  {
    id: firstPengampuId,
    nip: "19800002",
    name: "drg. Maya Putri, Sp.KG",
    department: "Konservasi",
    active: true,
  },
  {
    id: secondPengampuId,
    nip: "19800003",
    name: "drg. Hendra Wijaya, Sp.BM",
    department: "Bedah Mulut",
    active: true,
  },
];

function buildFixtureStudents(extraCount: number, secondStudentName: string) {
  const baseStudents = [
    { id: firstStudentId, nim: "042111001", name: "Sarah Amanda" },
    { id: secondStudentId, nim: "042111002", name: secondStudentName },
    { id: thirdStudentId, nim: "042111003", name: "Citra Maharani" },
  ];

  const extraStudents = Array.from({ length: extraCount }, (_, index) => {
    const number = index + 4;
    const suffix = String(number).padStart(3, "0");

    return {
      id: `50000000-0000-4000-8000-000000000${suffix}`,
      nim: `042111${suffix}`,
      name: `Mahasiswa Uji Panjang Nama Lengkap ke-${number} Fakultas Kedokteran Gigi`,
    };
  });

  return [...baseStudents, ...extraStudents];
}

function buildActiveStudents(withRoster: boolean, extraCount: number, secondStudentName: string) {
  if (!withRoster) return [];

  return buildFixtureStudents(extraCount, secondStudentName);
}

function createGradedSnapshotReader(
  classes: ClassesService,
  grades: GradesService,
): GradedDocumentSnapshotReader {
  return {
    async getGradedDocumentSnapshot(actor, requestedClassId) {
      const classSnapshot = await classes.getClassDocumentSnapshot(actor, requestedClassId);

      if (!classSnapshot.ok) return classSnapshot;

      const sheet = await grades.getGradeSheet(actor, requestedClassId);

      if (!sheet.ok) return sheet;

      const gradesByStudent = new Map(sheet.data.rows.map((row) => [row.studentId, row.grade]));

      const statusByStudent = new Map(
        sheet.data.rows.map((row) => [row.studentId, row.statusNilai]),
      );

      return success({
        context: classSnapshot.data.context,
        gradeSheet: {
          classId: requestedClassId,
          rosterVersion: classSnapshot.data.roster.rosterVersion,
          rows: classSnapshot.data.roster.students.map((student) => ({
            ...student,
            grade: gradesByStudent.get(student.studentId) ?? null,
            statusNilai: statusByStudent.get(student.studentId) ?? "belum_input",
          })),
        },
      });
    },
  };
}

function createFixtureGradeRows(
  withRoster: boolean,
  withSavedGrades: boolean,
): { classId: string; studentId: string; grade: StoredGrade }[] {
  if (!withRoster || !withSavedGrades) return [];

  return [
    {
      classId: dhunClassId,
      studentId: firstStudentId,
      grade: { method: "angka", numericGrade: 0, letterGrade: "E", revision: 1 },
    },
    {
      classId: dhunClassId,
      studentId: secondStudentId,
      grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 1 },
    },
  ];
}

export async function createDhunTestServices(options?: {
  withRoster?: boolean;
  withAssignments?: boolean;
  extraStudentsCount?: number;
  courseName?: string;
  secondStudentName?: string;
  withSavedGrades?: boolean;
  repository?: OperationalDocumentsRepository;
}) {
  const {
    withRoster = true,
    withAssignments = true,
    extraStudentsCount = 0,
    courseName = classContextMock.course.name,
    secondStudentName = "Bima Pratama",
    withSavedGrades = true,
    repository = new MemoryOperationalDocumentsRepository(),
  } = options ?? {};

  const activeStudents = buildActiveStudents(withRoster, extraStudentsCount, secondStudentName);

  const classes = createClassesService(
    new MemoryClassesRepository({
      courses: [
        {
          id: classRecordMock.courseId,
          programId: classRecordMock.programId,
          code: classContextMock.course.code,
          name: courseName,
        },
      ],
      classes: [classRecordMock],
      students: activeStudents,
      lecturers,
      rosterMemberships: activeStudents.map((student) => ({
        classId: dhunClassId,
        studentId: student.id,
        active: true,
      })),
    }),
  );

  if (withAssignments) {
    await classes.setPjmk(scaffoldAdministrator, dhunClassId, pjmkLecturerId);
    await classes.addLecturers(scaffoldAdministrator, dhunClassId, [firstPengampuId]);
  }

  const grades = createGradesService(
    new MemoryGradesRepository({
      classes: [{ id: dhunClassId, rosterVersion: 3 }],
      roster: activeStudents.map((student) => ({
        classId: dhunClassId,
        active: true,
        student: { studentId: student.id, nim: student.nim, name: student.name },
      })),
      grades: createFixtureGradeRows(withRoster, withSavedGrades),
    }),
  );

  return {
    classes,
    grades,
    documents: createOperationalDocumentsService({
      repository,
      classSnapshots: classes,
      gradedSnapshots: createGradedSnapshotReader(classes, grades),
    }),
  };
}
