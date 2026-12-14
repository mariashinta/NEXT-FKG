import { classContextMock } from "@/modules/classes";
import type { FilledGradeFormDocumentModel } from "@/modules/operational-documents";

export function makeFilledFormModel(
  students: FilledGradeFormDocumentModel["students"],
): FilledGradeFormDocumentModel {
  return {
    kind: "filled-grade-form",
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: classContextMock.pjmk,
      lecturers: classContextMock.lecturers,
    },
    students,
  };
}
