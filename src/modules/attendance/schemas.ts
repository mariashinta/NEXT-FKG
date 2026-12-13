import { z } from "zod";
import type { AttendanceFileType, AttendanceRole } from "./types";

const uuidSchema = z
  .string()
  .uuid()
  .transform((value) => value.toLowerCase());

export const attendanceClassTargetSchema = z.object({ classId: uuidSchema }).strict();

export const attendanceScanTargetSchema = z
  .object({ classId: uuidSchema, scanId: uuidSchema })
  .strict();

export const attendanceFileTypeSchema = z.enum(["application/pdf", "image/jpeg", "image/png"]);

export const attendanceScanSchema = z.object({
  id: z.string().uuid(),
  classId: z.string().uuid(),
  fileName: z.string().min(1).max(255),
  fileSize: z.number().int().min(1).max(5_242_880),
  fileType: attendanceFileTypeSchema,
  uploadedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
});

export const attendanceRoleSchema = z.enum(["PJMK", "Pengampu"]);

const attendanceTotalSchema = z.number().int().min(0).max(2_147_483_647).nullable();

export const lecturerAttendanceSchema = z.object({
  classId: z.string().uuid(),
  rows: z.array(
    z.object({
      lecturerId: z.string().uuid(),
      name: z.string().min(1),
      nip: z.string().min(1),
      roles: z.array(attendanceRoleSchema).min(1),
      total: attendanceTotalSchema,
    }),
  ),
});

const attendanceEntrySchema = z
  .object({ lecturerId: uuidSchema, total: attendanceTotalSchema })
  .strict();

function addDuplicateLecturerIssues(
  input: { entries: { lecturerId: string }[] },
  context: z.RefinementCtx,
) {
  const seen = new Set<string>();

  input.entries.forEach((entry, index) => {
    if (seen.has(entry.lecturerId)) {
      context.addIssue({
        code: "custom",
        path: ["entries", index, "lecturerId"],
        message: "Dosen hanya boleh muncul satu kali.",
      });
    }

    seen.add(entry.lecturerId);
  });
}

export const attendanceEntriesSchema = z
  .object({ entries: z.array(attendanceEntrySchema).min(1) })
  .strict()
  .superRefine(addDuplicateLecturerIssues);

export const savedAttendanceCountSchema = z.object({
  savedCount: z.number().int().nonnegative(),
});

export function attendanceRoleLabel(role: string): AttendanceRole {
  return role === "pjmk" ? "PJMK" : "Pengampu";
}

export function normalizeFileType(value: string): AttendanceFileType | null {
  const parsed = attendanceFileTypeSchema.safeParse(value);

  return parsed.success ? parsed.data : null;
}
