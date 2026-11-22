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

export const semesterDtoSchema = z.object({
  ...auditFieldsSchema,
  startYear: z.number().int(),
  endYear: z.number().int(),
  term: z.enum(["Ganjil", "Genap"]),
  active: z.boolean(),
});

export const courseDtoSchema = z.object({
  ...auditFieldsSchema,
  code: z.string().min(1),
  name: z.string().min(1),
  programId: z.string().uuid(),
});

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
