import { z } from "zod";

const uuid = z.string().uuid();
const writeUuid = (error: string) => z.uuid({ error }).transform((id) => id.toLowerCase());
const rosterClassId = writeUuid("Identitas kelas tidak sah.");
const rosterStudentId = writeUuid("Identitas mahasiswa tidak sah.");
const rosterStudentStatus = z.enum(["aktif", "cuti", "lulus", "mengundurkan_diri"]);

export const rosterMemberSchema = z.object({
  studentId: uuid,
  nim: z.string(),
  name: z.string(),
  programName: z.string().optional(),
  cohortYear: z.number().int().optional(),
  status: rosterStudentStatus.optional(),
});

export const activeRosterSchema = z.object({
  classId: uuid,
  rosterVersion: z.number().int().nonnegative(),
  students: z.array(rosterMemberSchema),
});

export const rosterSnapshotSchema = z.object({
  rosterVersion: z.number().int().nonnegative(),
  studentIds: z.array(uuid),
});

export const rosterClassIdSchema = z.object({ classId: rosterClassId }).strict();

export const addStudentsSchema = z
  .object({
    classId: rosterClassId,
    studentIds: z
      .array(rosterStudentId)
      .min(1, "Pilih setidaknya satu mahasiswa.")
      .refine((ids) => new Set(ids).size === ids.length, "Mahasiswa tidak boleh dipilih dua kali."),
  })
  .strict();

export const removeStudentSchema = z
  .object({ classId: rosterClassId, studentId: rosterStudentId })
  .strict();
