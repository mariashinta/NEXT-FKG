import { z } from "zod";

const uuid = z.string().uuid();
const writeUuid = (error: string) => z.uuid({ error }).transform((id) => id.toLowerCase());
const dateTime = z.string().datetime({ offset: true });

const cohortYear = z
  .number({ error: "Tahun angkatan wajib berupa angka." })
  .int("Tahun angkatan harus berupa bilangan bulat.")
  .min(1000, "Tahun angkatan harus terdiri dari empat digit.")
  .max(9999, "Tahun angkatan harus terdiri dari empat digit.");

export const classInputSchema = z
  .object({
    semesterId: writeUuid("Pilih semester aktif."),
    programId: writeUuid("Pilih Program Studi."),
    courseId: writeUuid("Pilih Mata Kuliah."),
    cohortYear,
  })
  .strict();

export const classChangesSchema = z
  .object({
    programId: writeUuid("Pilih Program Studi yang sah.").optional(),
    courseId: writeUuid("Pilih Mata Kuliah yang sah.").optional(),
    cohortYear: cohortYear.optional(),
  })
  .strict()
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    path: ["changes"],
    message: "Ubah setidaknya satu informasi kelas.",
  });

export const classFiltersSchema = z
  .object({
    semesterId: writeUuid("Identitas semester tidak sah.").optional(),
    programId: writeUuid("Identitas Program Studi tidak sah.").optional(),
    page: z.number({ error: "Halaman harus berupa bilangan bulat." }).int().min(1).default(1),
    limit: z
      .number({ error: "Jumlah data harus berupa bilangan bulat." })
      .int()
      .min(1)
      .max(100)
      .default(25),
  })
  .strict();

export const classRecordSchema = z.object({
  id: uuid,
  semesterId: uuid,
  programId: uuid,
  courseId: uuid,
  cohortYear: z.number().int(),
  name: z.string().min(1),
  rosterVersion: z.number().int().nonnegative(),
  createdAt: dateTime,
  updatedAt: dateTime,
});

export const classContextSchema = classRecordSchema.extend({
  semester: z.object({
    id: uuid,
    startYear: z.number().int(),
    endYear: z.number().int(),
    term: z.enum(["Ganjil", "Genap"]),
    active: z.boolean(),
  }),
  program: z.object({
    id: uuid,
    code: z.string(),
    name: z.string(),
    level: z.enum(["PPDGS", "S2", "S3"]),
  }),
  course: z.object({ id: uuid, code: z.string(), name: z.string() }),
  pjmk: z
    .object({
      assignmentId: uuid,
      lecturer: z.object({ id: uuid, nip: z.string(), name: z.string(), department: z.string() }),
    })
    .nullable(),
  lecturers: z.array(
    z.object({
      assignmentId: uuid,
      lecturer: z.object({ id: uuid, nip: z.string(), name: z.string(), department: z.string() }),
    }),
  ),
  activeStudentCount: z.number().int().nonnegative(),
});

export const rosterMemberSchema = z.object({ studentId: uuid, nim: z.string(), name: z.string() });

export const activeRosterSchema = z.object({
  classId: uuid,
  rosterVersion: z.number().int().nonnegative(),
  students: z.array(rosterMemberSchema),
});

export const rosterSnapshotSchema = z.object({
  rosterVersion: z.number().int().nonnegative(),
  studentIds: z.array(uuid),
});
