import { z } from "zod";

const uuid = z.string().uuid();
const dateTime = z.string().datetime({ offset: true });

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
