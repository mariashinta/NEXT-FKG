import { z } from "zod";
import { studentFiltersSchema } from "./schemas";

export const eligibleStudentFiltersSchema = studentFiltersSchema
  .pick({ page: true, limit: true, programId: true, cohortYear: true, search: true })
  .extend({
    excludedStudentIds: z
      .array(z.uuid("Identitas mahasiswa tidak sah.").transform((id) => id.toLowerCase()))
      .refine((ids) => new Set(ids).size === ids.length, "ID mahasiswa tidak boleh berulang."),
  })
  .strict();
