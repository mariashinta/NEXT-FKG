import { vi } from "vitest";
import type { ClassRecord } from "@/modules/classes";
import type { ClassCreationOptions } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import type { ClassesScreenProps } from "./classes-screen";

export const timestamp = "2026-11-22T02:00:00Z";
export const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
export const secondProgramId = "1a0a119f-12d4-4a17-9d8a-5c6600e3f4a0";
export const semesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
export const courseId = "aa344fb4-90e4-45c8-b458-70366c8e9182";
export const secondCourseId = "de8e6797-3427-4d0c-9880-fbccf34d1178";

export const options: ClassCreationOptions = {
  semesters: [
    {
      id: semesterId,
      startYear: 2026,
      endYear: 2027,
      term: "Ganjil",
      active: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ],
  programs: [
    {
      id: programId,
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
      defaultCapacity: 30,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: secondProgramId,
      code: "S3-DIKG",
      name: "Doktor Ilmu Kedokteran Gigi",
      level: "S3",
      defaultCapacity: 20,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ],
  courses: [
    {
      id: courseId,
      code: "MIKG601",
      name: "Metodologi Penelitian",
      programId,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: secondCourseId,
      code: "DIKG701",
      name: "Filsafat Ilmu",
      programId: secondProgramId,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ],
};

const savedClass: ClassRecord = {
  id: "7bb4a5f1-5dc6-40ca-9d06-5966b2270861",
  semesterId,
  programId,
  courseId,
  cohortYear: 2026,
  name: "S2 - MIKG - 2026",
  rosterVersion: 0,
  createdAt: timestamp,
  updatedAt: timestamp,
};

export function createActions(
  overrides: Partial<ClassesScreenProps["actions"]> = {},
): ClassesScreenProps["actions"] {
  return {
    loadOptions: vi.fn<ClassesScreenProps["actions"]["loadOptions"]>(
      async (selectedProgramId: string): Promise<Result<ClassCreationOptions>> => ({
        ok: true,
        data: {
          ...options,
          courses: options.courses.filter((course) => course.programId === selectedProgramId),
        },
      }),
    ),
    create: vi.fn<ClassesScreenProps["actions"]["create"]>(async (input) => ({
      ok: true,
      data: { ...savedClass, ...input },
    })),
    update: vi.fn<ClassesScreenProps["actions"]["update"]>(async (_id, changes) => ({
      ok: true,
      data: { ...savedClass, ...changes },
    })),
    ...overrides,
  };
}
