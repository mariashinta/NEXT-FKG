import { z } from "zod";

export const dashboardCountsSchema = z.object({
  programCount: z.number().int().nonnegative(),
  activeStudentCount: z.number().int().nonnegative(),
});
