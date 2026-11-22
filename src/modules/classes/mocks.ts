import { classContextSchema, classRecordSchema } from "./schemas";
import type { ClassContext, ClassRecord } from "./types";

export const classRecordMock: ClassRecord = classRecordSchema.parse({
  id: "bcd15fab-903c-4a44-9d90-bef74919953c",
  semesterId: "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0",
  programId: "68cc047d-0864-4207-a41b-1674139a1fac",
  courseId: "aa344fb4-90e4-45c8-b458-70366c8e9182",
  cohortYear: 2026,
  name: "S2 - MIKG - 2026",
  rosterVersion: 0,
  createdAt: "2026-11-22T02:00:00Z",
  updatedAt: "2026-11-22T02:00:00Z",
});

export const classContextMock: ClassContext = classContextSchema.parse({
  ...classRecordMock,
  semester: {
    id: classRecordMock.semesterId,
    startYear: 2026,
    endYear: 2027,
    term: "Ganjil",
    active: true,
  },
  program: {
    id: classRecordMock.programId,
    code: "S2-MIKG",
    name: "Magister Ilmu Kedokteran Gigi",
    level: "S2",
  },
  course: { id: classRecordMock.courseId, code: "MIKG601", name: "Metodologi Penelitian" },
  pjmk: null,
  lecturers: [],
  activeStudentCount: 0,
});
