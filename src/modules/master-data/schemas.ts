import { z } from "zod";

const auditFieldsSchema = {
  id: z.string().uuid(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
};

export const programDtoSchema = z.object({
  ...auditFieldsSchema,
  code: z.string().min(1),
  name: z.string().min(1),
  level: z.enum(["PPDGS", "S2", "S3"]),
  defaultCapacity: z.number().int().positive(),
});

export const programInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Kode program studi wajib diisi.")
      .max(50, "Kode maksimal 50 karakter."),
    name: z
      .string()
      .trim()
      .min(1, "Nama program studi wajib diisi.")
      .max(255, "Nama maksimal 255 karakter."),
    level: z.enum(["PPDGS", "S2", "S3"], { error: "Jenjang harus PPDGS, S2, atau S3." }),
    defaultCapacity: z
      .number({ error: "Kapasitas wajib berupa angka." })
      .int("Kapasitas harus berupa bilangan bulat.")
      .positive("Kapasitas harus lebih besar dari nol.")
      .max(2_147_483_647, "Kapasitas maksimal 2147483647."),
  })
  .strict();

export const programChangesSchema = programInputSchema
  .partial()
  .strict()
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    path: ["changes"],
    message: "Ubah setidaknya satu data program studi.",
  });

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

export type ProgramInput = z.infer<typeof programInputSchema>;

export type ProgramChanges = z.infer<typeof programChangesSchema>;

export type ProgramFilters = z.infer<typeof programFiltersSchema>;

const semesterYearSchema = z.number().int().min(1).max(2_147_483_647);

export const semesterInputSchema = z
  .object({
    startYear: semesterYearSchema.max(2_147_483_646),
    endYear: semesterYearSchema,
    term: z.enum(["Ganjil", "Genap"]),
    active: z.boolean().default(false),
  })
  .strict()
  .refine((input) => input.endYear === input.startYear + 1, {
    path: ["endYear"],
    message: "Tahun selesai harus satu tahun setelah tahun mulai.",
  });

export const semesterChangesSchema = z
  .object({
    startYear: semesterYearSchema.max(2_147_483_646).optional(),
    endYear: semesterYearSchema.optional(),
    term: z.enum(["Ganjil", "Genap"]).optional(),
  })
  .strict()
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    path: ["changes"],
    message: "Ubah setidaknya satu data semester.",
  });

export const semesterFiltersSchema = z
  .object({
    page: z.number().int().min(1, "Halaman harus dimulai dari 1.").default(1),
    limit: z
      .number()
      .int()
      .min(1, "Batas halaman minimal 1.")
      .max(100, "Batas halaman maksimal 100.")
      .default(25),
    active: z.boolean().optional(),
  })
  .strict();

export type SemesterInput = z.input<typeof semesterInputSchema>;

export type SemesterChanges = z.input<typeof semesterChangesSchema>;

export type SemesterFilters = z.input<typeof semesterFiltersSchema>;

export type SemesterListFilters = z.infer<typeof semesterFiltersSchema>;

export const semesterDtoSchema = z.object({
  ...auditFieldsSchema,
  startYear: z.number().int(),
  endYear: z.number().int(),
  term: z.enum(["Ganjil", "Genap"]),
  active: z.boolean(),
});

export const courseDtoSchema = z.object({
  ...auditFieldsSchema,
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  programId: z.string().uuid(),
});

const studentStatuses = ["aktif", "cuti", "lulus", "mengundurkan_diri"] as const;
const latestCohortYear = new Date().getFullYear() + 1;

const studentFieldsSchema = {
  nim: z
    .string()
    .trim()
    .min(8, "NIM minimal 8 karakter.")
    .max(20, "NIM maksimal 20 karakter.")
    .regex(/^[A-Za-z0-9]+$/, "NIM hanya boleh berisi huruf dan angka."),
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(255, "Nama maksimal 255 karakter."),
  cohortYear: z
    .number()
    .int("Angkatan harus berupa bilangan bulat.")
    .min(2000, "Angkatan minimal 2000.")
    .max(latestCohortYear, "Angkatan melampaui batas."),
  programId: z.string().uuid("Program studi tidak sah."),
  status: z.enum(studentStatuses),
  email: z.email().max(255, "Email maksimal 255 karakter.").nullable().optional(),
  phone: z.string().trim().max(25, "Nomor telepon maksimal 25 karakter.").nullable().optional(),
};

export const studentInputSchema = z
  .object({
    ...studentFieldsSchema,
    status: z.enum(studentStatuses).default("aktif"),
  })
  .strict();

export const studentChangesSchema = z
  .object(studentFieldsSchema)
  .partial()
  .strict()
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    path: ["changes"],
    message: "Ubah setidaknya satu data mahasiswa.",
  });

export const studentFiltersSchema = z
  .object({
    page: z.number().int().min(1, "Halaman harus dimulai dari 1.").default(1),
    limit: z
      .number()
      .int()
      .min(1, "Batas halaman minimal 1.")
      .max(100, "Batas halaman maksimal 100.")
      .default(25),
    search: z.string().trim().max(255, "Pencarian maksimal 255 karakter.").optional(),
    programId: z.string().uuid("Program studi tidak sah.").optional(),
    cohortYear: z
      .number()
      .int("Angkatan harus berupa bilangan bulat.")
      .min(2000, "Angkatan minimal 2000.")
      .max(latestCohortYear, "Angkatan melampaui batas.")
      .optional(),
    status: z.enum(studentStatuses).optional(),
  })
  .strict();

export type StudentInput = z.input<typeof studentInputSchema>;

export type StudentChanges = z.input<typeof studentChangesSchema>;

export type StudentFilters = z.infer<typeof studentFiltersSchema>;

export const studentDtoSchema = z.object({
  ...auditFieldsSchema,
  nim: z.string().min(1),
  name: z.string().min(1),
  cohortYear: z.number().int(),
  programId: z.string().uuid(),
  status: z.enum(["aktif", "cuti", "lulus", "mengundurkan_diri"]),
  email: z.email().nullable(),
  phone: z.string().nullable(),
});

export const lecturerDtoSchema = z.object({
  ...auditFieldsSchema,
  nip: z.string().min(1),
  name: z.string().min(1),
  department: z.string().min(1),
  active: z.boolean(),
});

const lecturerFieldsSchema = {
  nip: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{8,30}$/, "NIP harus terdiri dari 8 sampai 30 karakter alfanumerik."),
  name: z.string().trim().min(2, "Nama dosen minimal 2 karakter.").max(255),
  department: z.string().trim().min(1, "Departemen wajib diisi.").max(255),
};

export const lecturerInputSchema = z
  .object({ ...lecturerFieldsSchema, active: z.boolean().default(true) })
  .strict();

export const lecturerChangesSchema = z
  .object({ ...lecturerFieldsSchema, active: z.boolean() })
  .partial()
  .strict()
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    path: ["changes"],
    message: "Ubah setidaknya satu data dosen.",
  });

const lecturerPaginationFields = {
  page: z.number().int().min(1, "Halaman harus dimulai dari 1.").default(1),
  limit: z
    .number()
    .int()
    .min(1, "Batas halaman minimal 1.")
    .max(100, "Batas halaman maksimal 100.")
    .default(25),
  search: z.string().trim().max(255, "Pencarian maksimal 255 karakter.").optional(),
  department: z.string().trim().min(1).max(255).optional(),
};

export const lecturerFiltersSchema = z
  .object({ ...lecturerPaginationFields, active: z.boolean().optional() })
  .strict();

export const eligibleLecturerFiltersSchema = z.object(lecturerPaginationFields).strict();

export type LecturerInput = z.input<typeof lecturerInputSchema>;

export type LecturerCreateData = z.output<typeof lecturerInputSchema>;

export type LecturerChanges = z.input<typeof lecturerChangesSchema>;

export type LecturerChangeData = z.output<typeof lecturerChangesSchema>;

export type LecturerFilters = z.input<typeof lecturerFiltersSchema>;

export type LecturerFilterData = z.output<typeof lecturerFiltersSchema>;

export type EligibleLecturerFilters = z.input<typeof eligibleLecturerFiltersSchema>;

export type EligibleLecturerFilterData = z.output<typeof eligibleLecturerFiltersSchema>;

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

export const masterDtoSchema = z.union([
  programDtoSchema,
  semesterDtoSchema,
  courseDtoSchema,
  studentDtoSchema,
  lecturerDtoSchema,
]);

export const importReportSchema = z.object({
  inserted: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  issues: z.array(
    z.object({
      row: z.number().int().positive(),
      field: z.string().min(1),
      message: z.string().min(1),
    }),
  ),
});

export const downloadSchema = z.object({
  contentType: z.string().min(1),
  fileName: z.string().min(1),
  bytes: z.instanceof(Uint8Array),
});
