import { render } from "@testing-library/react";
import type { ComponentProps } from "react";
import type { ClassContext } from "@/modules/classes";
import type { LecturerDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { LecturerAssignmentScreen } from "./lecturer-assignment-screen";

type AssignmentActions = ComponentProps<typeof LecturerAssignmentScreen>["actions"];

export const firstLecturer: LecturerDto = {
  id: "lecturer-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  nip: "19800001",
  name: "Dr. Sari",
  department: "Konservasi Gigi",
  active: true,
};

export const secondLecturer: LecturerDto = {
  ...firstLecturer,
  id: "lecturer-2",
  nip: "19800002",
  name: "Dr. Budi",
  department: "Ortodonsia",
};

export const thirdLecturer: LecturerDto = {
  ...firstLecturer,
  id: "lecturer-3",
  nip: "19800003",
  name: "Dr. Maya",
  department: "Ortodonsia",
};

export function createClassContext(overrides: Partial<ClassContext> = {}): ClassContext {
  return {
    id: "class-1",
    semesterId: "semester-1",
    programId: "program-1",
    courseId: "course-1",
    cohortYear: 2026,
    name: "S2 - MIKG - 2026",
    rosterVersion: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    semester: {
      id: "semester-1",
      startYear: 2026,
      endYear: 2027,
      term: "Ganjil",
      active: true,
    },
    program: { id: "program-1", code: "MIKG", name: "Ilmu Kedokteran Gigi", level: "S2" },
    course: { id: "course-1", code: "KONS", name: "Konservasi" },
    pjmk: null,
    lecturers: [],
    activeStudentCount: 0,
    ...overrides,
  };
}

export function toAssignment(lecturer: LecturerDto, assignmentId: string) {
  return {
    assignmentId,
    lecturer: {
      id: lecturer.id,
      nip: lecturer.nip,
      name: lecturer.name,
      department: lecturer.department,
    },
  };
}

export function renderScreen(
  classItem = createClassContext(),
  eligibleLecturers = [firstLecturer, secondLecturer, thirdLecturer],
  eligibleLecturersError?: string,
  actionOverrides: Partial<AssignmentActions> = {},
): void {
  const actions: AssignmentActions = {
    setPjmk: async (_classId, lecturerId): Promise<Result<ClassContext>> => {
      const lecturer = eligibleLecturers.find(({ id }) => id === lecturerId);

      if (!lecturer) {
        return {
          ok: false,
          error: {
            code: "NOT_FOUND",
            message: "Kelas, dosen, atau penugasan tidak ditemukan.",
          },
        };
      }

      return {
        ok: true,
        data: {
          ...classItem,
          pjmk: toAssignment(lecturer, classItem.pjmk?.assignmentId ?? "assignment-pjmk"),
        },
      };
    },
    addLecturers: async (_classId, lecturerIds): Promise<Result<ClassContext>> => ({
      ok: true,
      data: {
        ...classItem,
        lecturers: [
          ...classItem.lecturers,
          ...eligibleLecturers
            .filter(({ id }) => lecturerIds.includes(id))
            .map((lecturer) => toAssignment(lecturer, `assignment-${lecturer.id}`)),
        ],
      },
    }),
    removeAssignment: async (_classId, assignmentId): Promise<Result<ClassContext>> => ({
      ok: true,
      data: {
        ...classItem,
        lecturers: classItem.lecturers.filter(
          ({ assignmentId: currentAssignmentId }) => currentAssignmentId !== assignmentId,
        ),
      },
    }),
    ...actionOverrides,
  };

  render(
    <LecturerAssignmentScreen
      attendance={{ scans: [], rows: [] }}
      classItem={classItem}
      eligibleLecturers={eligibleLecturers}
      eligibleLecturersError={eligibleLecturersError}
      actions={actions}
      onSaveTotals={async () => ({ ok: true, data: { savedCount: 0 } })}
    />,
  );
}
