import { z } from "zod";
import { rosterMemberSchema } from "@/modules/classes";

export const letterGradeSchema = z.enum(["A", "B+", "B", "C+", "C", "D", "E"]);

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

const numericGradeInputSchema = z
  .number({ error: "Nilai angka harus berupa angka." })
  .min(0, { error: "Nilai angka minimal 0." })
  .max(100, { error: "Nilai angka maksimal 100." })
  .refine(
    (value) =>
      !value.toString().includes("e") && (value.toString().split(".")[1]?.length ?? 0) <= 2,
    { error: "Nilai angka maksimal dua angka desimal." },
  );

export const gradeSheetSchema = z.object({
  classId: z.string().uuid(),
  rosterVersion: z.number().int().nonnegative(),
  rows: z.array(rosterMemberSchema.extend({ grade: storedGradeSchema.nullable() })),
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
