import { classContextMock } from "@/modules/classes";
import type { DhunDocumentModel } from "./use-dhun-document-state";

export const dhunTestClassId = classContextMock.id;

export function createDhunScreenTestModel(options?: {
  examType?: "uas" | "uts";
  pjmkName?: string;
  pengampuName?: string;
  students?: DhunDocumentModel["students"];
}): DhunDocumentModel {
  return {
    kind: "dhun",
    examType: options?.examType ?? "uas",
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: {
        assignmentId: "40000000-0000-4000-8000-000000000001",
        lecturer: {
          id: "40000000-0000-4000-8000-000000000002",
          nip: "19800001",
          name: options?.pjmkName ?? "drg. R. Aditya, Sp.KG",
          department: "Konservasi",
        },
      },
      lecturers: [
        {
          assignmentId: "40000000-0000-4000-8000-000000000003",
          lecturer: {
            id: "40000000-0000-4000-8000-000000000004",
            nip: "19800002",
            name: options?.pengampuName ?? "drg. Maya Putri, Sp.KG",
            department: "Konservasi",
          },
        },
      ],
    },
    students: options?.students ?? [
      {
        studentId: "50000000-0000-4000-8000-000000000001",
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: 88,
        letterGrade: "A",
      },
    ],
  };
}
