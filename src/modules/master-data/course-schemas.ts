import { z } from "zod";

export const courseInputSchema = z
  .object({
    code: z.string().trim().min(1, "Kode mata kuliah wajib diisi.").max(50),
    name: z.string().trim().min(1, "Nama mata kuliah wajib diisi.").max(255),
    programId: z.uuid({ error: "Program studi wajib dipilih." }),
  })
  .strict();

export const courseChangesSchema = courseInputSchema
  .partial()
  .strict()
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    path: ["changes"],
    message: "Ubah setidaknya satu data mata kuliah.",
  });

export const courseFiltersSchema = z
  .object({
    page: z.number().int().min(1, "Halaman harus dimulai dari 1.").default(1),
    limit: z.number().int().min(1).max(100).default(25),
    programId: z.uuid().optional(),
    search: z.string().trim().max(255).optional(),
  })
  .strict();

export const classCreationOptionsFiltersSchema = z
  .object({ programId: z.uuid().optional() })
  .strict();

export type CourseInput = z.input<typeof courseInputSchema>;

export type CourseCreateData = z.output<typeof courseInputSchema>;

export type CourseChanges = z.input<typeof courseChangesSchema>;

export type CourseChangeData = z.output<typeof courseChangesSchema>;

export type CourseFilters = z.input<typeof courseFiltersSchema>;

export type CourseFilterData = z.output<typeof courseFiltersSchema>;

export type ClassCreationOptionsFilters = z.input<typeof classCreationOptionsFiltersSchema>;
