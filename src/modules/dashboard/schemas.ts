import { z } from "zod";
import { archiveCompletenessSchema } from "@/modules/archive";

export const operationalSummarySchema = z.object({
  programCount: z.number().int().nonnegative(),
  activeClassCount: z.number().int().nonnegative(),
  activeStudentCount: z.number().int().nonnegative(),
  archive: archiveCompletenessSchema,
});
