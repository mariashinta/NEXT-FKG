import { z } from "zod";
import { rosterMemberSchema } from "@/modules/classes";
import { letterGradeSchema, numericGradeInputSchema } from "./grade-rules";

export { letterGradeSchema };

export const statusNilaiSchema = z.enum(["belum_input", "sementara", "final"]);

export const storedGradeSchema = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("angka"),
    numericGrade: z.number().min(0).max(100),
    letterGrade: letterGradeSchema,
    revision: z.number().int().positive(),
  }),
  z.object({
    method: z.literal("huruf"),
    numericGrade: z.null(),
    letterGrade: letterGradeSchema,
    revision: z.number().int().positive(),
  }),
]);

export const gradeSheetSchema = z.object({
  classId: z.string().uuid(),
  rosterVersion: z.number().int().nonnegative(),
  rows: z.array(
    rosterMemberSchema.extend({
      grade: storedGradeSchema.nullable(),
      statusNilai: statusNilaiSchema,
    }),
  ),
});

export const gradeEditSchema = z.discriminatedUnion("method", [
  z
    .object({
      studentId: z
        .string()
        .uuid()
        .transform((id) => id.toLowerCase()),
      revision: z.number().int().positive().nullable(),
      method: z.literal("angka"),
      numericGrade: numericGradeInputSchema,
    })
    .strict(),
  z
    .object({
      studentId: z
        .string()
        .uuid()
        .transform((id) => id.toLowerCase()),
      revision: z.number().int().positive().nullable(),
      method: z.literal("huruf"),
      letterGrade: letterGradeSchema,
    })
    .strict(),
]);

const gradeEditsObjectSchema = z
  .object({
    rosterVersion: z.number().int().nonnegative(),
    edits: z.array(gradeEditSchema).min(1),
  })
  .strict();

function addDuplicateStudentIssues(
  input: { edits: { studentId: string }[] },
  context: z.RefinementCtx,
) {
  const seen = new Set<string>();

  input.edits.forEach((edit, index) => {
    if (seen.has(edit.studentId)) {
      context.addIssue({
        code: "custom",
        path: ["edits", index, "studentId"],
        message: "Mahasiswa hanya boleh muncul satu kali.",
      });
    }

    seen.add(edit.studentId);
  });
}

export const gradeEditsSchema = gradeEditsObjectSchema.superRefine(addDuplicateStudentIssues);

export const savedGradeCountSchema = z.object({ savedCount: z.number().int().nonnegative() });

export const gradeStatusInputSchema = z
  .object({
    studentId: z
      .string()
      .uuid()
      .transform((id) => id.toLowerCase()),
    status: statusNilaiSchema,
  })
  .strict();

export const savedGradeStatusSchema = z.object({
  studentId: z.string().uuid(),
  statusNilai: statusNilaiSchema,
});
