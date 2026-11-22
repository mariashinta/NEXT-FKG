import { classContextMock } from "@/modules/classes";
import { documentModelSchema } from "./schemas";
import type { DocumentRequest, OperationalDocumentModel } from "./types";

const context = { ...classContextMock, activeStudentCount: 1 };

const student = {
  studentId: "19840597-731b-4ed2-b025-34e449ae334a",
  nim: "042111001",
  name: "Sarah Amanda",
};

export function mockDocumentModel(request: DocumentRequest): OperationalDocumentModel {
  if (request.kind === "dhk") {
    return documentModelSchema.parse({
      context,
      kind: "dhk",
      students: [student],
      meetingCount: 16,
    });
  }

  const gradedStudent = { ...student, numericGrade: 87.5, letterGrade: "A" };

  if (request.kind === "dhun") {
    return documentModelSchema.parse({
      context,
      kind: "dhun",
      examType: request.examType,
      students: [gradedStudent],
    });
  }

  return documentModelSchema.parse({
    context,
    kind: "filled-grade-form",
    students: [gradedStudent],
  });
}
