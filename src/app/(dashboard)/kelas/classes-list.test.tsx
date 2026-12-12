// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { ClassContext } from "@/modules/classes";
import type { ClassCreationOptions } from "@/modules/master-data";
import { ClassList } from "./classes-list";
import { ClassesScreen } from "./classes-screen";
import type { ClassesScreenProps } from "./classes-screen";

const timestamp = "2026-11-22T02:00:00Z";
const filterProgramId = "68cc047d-0864-4207-a41b-1674139a1fac";
const activeSemesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
const inactiveSemesterId = "2f8807c8-e6f1-4a92-8954-a4883f68fd8f";
const unavailableSemesterId = "511746a7-95f3-46ec-bc38-973fb225e8c1";
const unavailableProgramId = "c54e7490-6a34-40e0-92f5-e1bb449f5b0b";

const filterOptions: ClassCreationOptions = {
  semesters: [
    {
      id: activeSemesterId,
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
      id: filterProgramId,
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
      defaultCapacity: 30,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ],
  courses: [],
};

const actions: ClassesScreenProps["actions"] = {
  create: async () => ({
    ok: false,
    error: { code: "INTERNAL_ERROR", message: "Tidak digunakan dalam tes." },
  }),
  update: async () => ({
    ok: false,
    error: { code: "INTERNAL_ERROR", message: "Tidak digunakan dalam tes." },
  }),
  loadOptions: async () => ({
    ok: false,
    error: { code: "INTERNAL_ERROR", message: "Tidak digunakan dalam tes." },
  }),
};

const classWithSummary: ClassContext = {
  ...classContextMock,
  pjmk: {
    assignmentId: "f5a93be6-57f8-4e42-9fc7-d3429f401d4d",
    lecturer: {
      id: "e10faf9b-4fc2-462b-bdd8-4e81dc86d215",
      nip: "198511102015041001",
      name: "Dr. Ratna Sari",
      department: "Konservasi Gigi",
    },
  },
  activeStudentCount: 3,
};

describe("Class list", () => {
  afterEach(() => cleanup());

  it("AC-KL-004.01 shows class name, course, program, PJMK, and participant count", () => {
    render(<ClassList classes={[classWithSummary]} loadError={null} onEdit={() => undefined} />);

    const row = screen.getByRole("row", { name: /S2 - MIKG - 2026/ });

    expect(within(row).getByText("S2 - MIKG - 2026")).toBeVisible();
    expect(within(row).getByText("MIKG601 — Metodologi Penelitian")).toBeVisible();
    expect(within(row).getByText("S2-MIKG")).toBeVisible();
    expect(within(row).getByText("Magister Ilmu Kedokteran Gigi")).toBeVisible();
    expect(within(row).getByText("Dr. Ratna Sari")).toBeVisible();
    expect(within(row).getByText("3")).toBeVisible();
  });

  it("AC-KL-004.02 puts selected semester and program filters in the URL", () => {
    const inactiveSemester = {
      ...filterOptions.semesters[0],
      id: inactiveSemesterId,
      startYear: 2025,
      endYear: 2026,
      term: "Genap" as const,
      active: false,
    };

    render(
      <ClassesScreen
        actions={actions}
        initialClasses={[]}
        options={filterOptions}
        filters={{ semesterId: inactiveSemesterId, programId: filterProgramId }}
        filterSemesters={[...filterOptions.semesters, inactiveSemester]}
        pagination={{ page: 1, limit: 25, total: 50 }}
      />,
    );

    const filterForm = screen.getByRole("form", { name: "Penyaring kelas" });
    const semesterSelect = screen.getByLabelText("Filter semester");
    const programSelect = screen.getByLabelText("Filter Program Studi");

    expect(filterForm).toHaveAttribute("method", "get");
    expect(filterForm).toHaveAttribute("action", "/kelas");
    expect(semesterSelect).toHaveAttribute("name", "semesterId");
    expect(programSelect).toHaveAttribute("name", "programId");
    expect(semesterSelect).toHaveValue(inactiveSemesterId);
    expect(programSelect).toHaveValue(filterProgramId);
    expect(screen.getByRole("option", { name: "Genap 2025/2026 (nonaktif)" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Halaman berikutnya" })).toHaveAttribute(
      "href",
      expect.stringContaining(`semesterId=${inactiveSemesterId}`),
    );
    expect(screen.getByRole("link", { name: "Halaman berikutnya" })).toHaveAttribute(
      "href",
      expect.stringContaining(`programId=${filterProgramId}`),
    );
  });

  it("AC-KL-004.02 keeps unavailable saved filters visibly selected", () => {
    render(
      <ClassesScreen
        actions={actions}
        initialClasses={[]}
        options={filterOptions}
        filters={{ semesterId: unavailableSemesterId, programId: unavailableProgramId }}
        filterSemesters={filterOptions.semesters}
        pagination={{ page: 1, limit: 25, total: 0 }}
      />,
    );

    const semesterSelect = screen.getByLabelText("Filter semester");
    const programSelect = screen.getByLabelText("Filter Program Studi");

    expect(semesterSelect).toHaveValue(unavailableSemesterId);
    expect(
      within(semesterSelect).getByRole("option", { name: "Semester tidak tersedia" }),
    ).toBeInTheDocument();
    expect(programSelect).toHaveValue(unavailableProgramId);
    expect(
      within(programSelect).getByRole("option", { name: "Program Studi tidak tersedia" }),
    ).toBeInTheDocument();
  });

  it("AC-KL-004.03 marks a missing PJMK and visibly shows zero participants", () => {
    render(<ClassList classes={[classContextMock]} loadError={null} onEdit={() => undefined} />);

    const row = screen.getByRole("row", { name: /S2 - MIKG - 2026/ });

    expect(within(row).getByText("Belum ditetapkan")).toBeVisible();
    expect(within(row).getByText("0")).toBeVisible();
  });
});
