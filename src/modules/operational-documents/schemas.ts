import { z } from "zod";
import { classContextSchema, rosterMemberSchema } from "@/modules/classes";
import { letterGradeSchema } from "@/modules/grades";

const documentContextSchema = classContextSchema.pick({
  id: true,
  name: true,
  cohortYear: true,
  semester: true,
  course: true,
  program: true,
  pjmk: true,
  lecturers: true,
});

const documentStudentSchema = rosterMemberSchema.extend({
  numericGrade: z.number().nullable(),
  letterGrade: letterGradeSchema.nullable(),
});

export const documentModelSchema = z.discriminatedUnion("kind", [
  z.object({
    context: documentContextSchema,
    kind: z.literal("dhk"),
    students: z.array(rosterMemberSchema),
    meetingCount: z.literal(16),
  }),
  z.object({
    context: documentContextSchema,
    kind: z.literal("dhun"),
    examType: z.enum(["uas", "uts"]),
    students: z.array(documentStudentSchema),
  }),
  z.object({
    context: documentContextSchema,
    kind: z.literal("filled-grade-form"),
    students: z.array(documentStudentSchema),
  }),
]);
