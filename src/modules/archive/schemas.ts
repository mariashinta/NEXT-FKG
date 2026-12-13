import { z } from "zod";
import { classContextSchema } from "@/modules/classes";

const uuid = z.uuid();

export const archiveClassTargetSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
});

export const archiveKindSchema = z.enum(["dhk", "dhun"], {
  error: "Jenis dokumen arsip harus DHK atau DHUN.",
});

export const archiveUploadInputSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
  kind: archiveKindSchema,
  requestId: z
    .uuid({ error: "ID permintaan unggah tidak sah." })
    .transform((id) => id.toLowerCase()),
});

export const archivePreviewTargetSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
  archiveId: z.uuid({ error: "Identitas arsip tidak sah." }).transform((id) => id.toLowerCase()),
});

export const archiveOperationTargetSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
  requestId: z
    .uuid({ error: "ID permintaan arsip tidak sah." })
    .transform((id) => id.toLowerCase()),
});

export const archiveRemoveInputSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
  archiveId: z.uuid({ error: "Identitas arsip tidak sah." }).transform((id) => id.toLowerCase()),
  requestId: z
    .uuid({ error: "ID permintaan hapus tidak sah." })
    .transform((id) => id.toLowerCase()),
});

export const archiveMutationSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("completed"), archiveId: uuid }),
  z.object({ status: z.literal("pending"), requestId: uuid }),
  z.object({ status: z.literal("failed"), code: z.string().min(1), message: z.string().min(1) }),
]);

export const archiveEntrySchema = z.object({
  id: uuid,
  classId: uuid,
  kind: z.enum(["dhk", "dhun"]),
  fileName: z.string().min(1),
  fileSize: z.number().int().nonnegative(),
  fileType: z.enum(["application/pdf", "image/jpeg", "image/png"]),
  uploadedBy: uuid.nullable(),
  createdAt: z.string().datetime({ offset: true }),
});

export const archiveLastChangedAtSchema = z.string().datetime({ offset: true }).nullable();

export const archiveCompletenessSchema = z.object({
  classCount: z.number().int().nonnegative(),
  dhkUploaded: z.number().int().nonnegative(),
  dhunUploaded: z.number().int().nonnegative(),
  completeClassCount: z.number().int().nonnegative(),
});

export const archiveScopeSchema = z
  .object({
    semesterId: z
      .uuid({ error: "Identitas semester tidak sah." })
      .transform((id) => id.toLowerCase())
      .optional(),
    programId: z
      .uuid({ error: "Identitas Program Studi tidak sah." })
      .transform((id) => id.toLowerCase())
      .optional(),
  })
  .strict();

export const archiveStatusFilterSchema = z.enum(
  [
    "complete",
    "incomplete",
    "uploaded",
    "dhk-uploaded",
    "dhk-pending",
    "dhun-uploaded",
    "dhun-pending",
  ],
  { error: "Status arsip tidak sah." },
);

export const archiveViewFiltersSchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(120, { error: "Pencarian arsip maksimal 120 karakter." })
      .optional(),
    status: archiveStatusFilterSchema.optional(),
  })
  .strict();

export const archiveSummarySchema = z.object({
  classId: uuid,
  className: z.string().min(1),
  semester: classContextSchema.shape.semester,
  program: classContextSchema.shape.program,
  course: classContextSchema.shape.course,
  dhk: z.enum(["menunggu", "sudah_unggah"]),
  dhun: z.enum(["menunggu", "sudah_unggah"]),
  completedKinds: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  lastChangedAt: archiveLastChangedAtSchema,
});

export const archiveClassStatusSchema = z.object({
  dhk: z.enum(["menunggu", "sudah_unggah"]),
  dhun: z.enum(["menunggu", "sudah_unggah"]),
});

export const archiveWorkspaceSummarySchema = z.object({
  rows: archiveSummarySchema.array(),
  completeness: archiveCompletenessSchema,
});
