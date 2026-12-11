import { z } from "zod";
import { archiveCompletenessSchema } from "@/modules/archive";

const sectionErrorSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
});

const archiveStatusSchema = z.enum(["menunggu", "sudah_unggah"]);

const dashboardClassRowSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  cohortYear: z.number().int(),
  courseName: z.string().min(1),
  programName: z.string().min(1),
  pjmkName: z.string().min(1).nullable(),
  activeStudentCount: z.number().int().nonnegative(),
  dhk: archiveStatusSchema.nullable(),
  dhun: archiveStatusSchema.nullable(),
});

export const operationalSummarySchema = z.object({
  programCount: z.number().int().nonnegative(),
  activeClassCount: z.number().int().nonnegative(),
  activeStudentCount: z.number().int().nonnegative(),
  updatedAt: z.string().datetime({ offset: true }),
  classes: z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), data: z.array(dashboardClassRowSchema) }),
    z.object({ ok: z.literal(false), error: sectionErrorSchema }),
  ]),
  archive: z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), data: archiveCompletenessSchema }),
    z.object({ ok: z.literal(false), error: sectionErrorSchema }),
  ]),
});
