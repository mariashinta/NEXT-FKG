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

export const gradeSheetSchema = z.object({
  classId: z.string().uuid(),
  rosterVersion: z.number().int().nonnegative(),
  rows: z.array(rosterMemberSchema.extend({ grade: storedGradeSchema.nullable() })),
});

export const gradeEditSchema = z.discriminatedUnion("method", [
  z.object({
    studentId: z.string().uuid(),
    revision: z.number().int().positive().nullable(),
    method: z.literal("angka"),
    numericGrade: z.number().min(0).max(100),
  }),
  z.object({
    studentId: z.string().uuid(),
    revision: z.number().int().positive().nullable(),
    method: z.literal("huruf"),
    letterGrade: letterGradeSchema,
  }),
]);

export const gradeEditsSchema = z.object({
  rosterVersion: z.number().int().nonnegative(),
  edits: z.array(gradeEditSchema).min(1),
});

export const savedGradeCountSchema = z.object({ savedCount: z.number().int().nonnegative() });
