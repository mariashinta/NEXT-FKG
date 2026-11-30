import { render } from "@testing-library/react";
import type { SemesterDto } from "@/modules/master-data";
import type { SemesterScreenActions } from "./semester-screen";
import { classSemesterIds, semesterFixtures } from "./semester-fixtures";
import { SemesterScreen } from "./semester-screen";

const timestamp = "2026-11-22T02:00:00Z";

export function semester(
  index: number,
  values: Partial<Pick<SemesterDto, "startYear" | "term" | "active">> = {},
): SemesterDto {
  return {
    id: `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    startYear: values.startYear ?? 2025,
    endYear: (values.startYear ?? 2025) + 1,
    term: values.term ?? "Ganjil",
    active: values.active ?? false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function renderScreen(
  initialSemesters: SemesterDto[] = semesterFixtures,
  initialError?: string,
) {
  const actions: SemesterScreenActions = {
    async create(input) {
      const duplicate = initialSemesters.some(
        (existing) => existing.startYear === input.startYear && existing.term === input.term,
      );

      if (duplicate) {
        return {
          ok: false,
          error: {
            code: "CONFLICT",
            message: "Kombinasi tahun ajaran dan jenis semester sudah digunakan.",
          },
        };
      }

      return {
        ok: true,
        data: semester(5, {
          startYear: input.startYear,
          term: input.term,
          active: input.active,
        }),
      };
    },
    async update(id, changes) {
      const existing = initialSemesters.find((item) => item.id === id);

      if (!existing) {
        return { ok: false, error: { code: "NOT_FOUND", message: "Semester tidak ditemukan." } };
      }

      return { ok: true, data: { ...existing, ...changes, updatedAt: timestamp } };
    },
    async remove(id) {
      if (classSemesterIds.includes(id)) {
        return {
          ok: false,
          error: {
            code: "MASTER_IN_USE",
            message: "Semester masih memiliki kelas dan tidak dapat dihapus.",
          },
        };
      }

      return { ok: true, data: { id } };
    },
    async setActive(id, active) {
      const existing = initialSemesters.find((item) => item.id === id);

      if (!existing) {
        return { ok: false, error: { code: "NOT_FOUND", message: "Semester tidak ditemukan." } };
      }

      return { ok: true, data: { ...existing, active, updatedAt: timestamp } };
    },
  };

  const rendered = render(
    <SemesterScreen
      actions={actions}
      initialError={initialError}
      initialPage={{ page: 1, limit: 25, total: initialSemesters.length }}
      initialSemesters={initialSemesters}
    />,
  );

  return { ...rendered, actions };
}
