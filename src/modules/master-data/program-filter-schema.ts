import { z } from "zod";

export const programFiltersSchema = z
  .object({
    page: z.number().int().min(1, "Halaman harus dimulai dari 1.").default(1),
    limit: z
      .number()
      .int()
      .min(1, "Batas halaman minimal 1.")
      .max(100, "Batas halaman maksimal 100.")
      .default(25),
    search: z.string().trim().max(255, "Pencarian maksimal 255 karakter.").optional(),
    level: z.enum(["PPDGS", "S2", "S3"], { error: "Jenjang harus PPDGS, S2, atau S3." }).optional(),
  })
  .strict();

export type ProgramFilters = z.infer<typeof programFiltersSchema>;
