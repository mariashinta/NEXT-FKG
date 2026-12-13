// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { ActiveRoster } from "@/modules/classes";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import type { Page } from "@/modules/shared";
import { ClassRosterScreen } from "./class-roster-screen";
import type { ClassRosterScreenProps } from "./class-roster-screen";
import type { EligibleStudentQuery } from "./student-roster-types";

const timestamp = "2026-12-01T02:00:00Z";

const student: StudentDto = {
  id: "22222222-2222-4222-8222-222222222222",
  nim: "042111002",
  name: "Rani Putri",
  cohortYear: classContextMock.cohortYear,
  programId: classContextMock.program.id,
  status: "aktif",
  email: null,
  phone: null,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const program: ProgramDto = {
  id: classContextMock.program.id,
  code: classContextMock.program.code,
  name: classContextMock.program.name,
  level: classContextMock.program.level,
  defaultCapacity: 30,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const secondProgram: ProgramDto = {
  ...program,
  id: "33333333-3333-4333-8333-333333333333",
  code: "S3-DIKG",
  name: "Doktor Ilmu Kedokteran Gigi",
};

const filteredStudent: StudentDto = {
  ...student,
  id: "44444444-4444-4444-8444-444444444444",
  nim: "052111001",
  name: "Dina Pertiwi",
  cohortYear: 2025,
  programId: secondProgram.id,
};

const eligiblePage: Page<StudentDto> = {
  items: [student],
  page: 1,
  limit: 25,
  total: 1,
};

function createActions(
  loadEligibleStudents: ClassRosterScreenProps["actions"]["loadEligibleStudents"] = async () =>
    success(eligiblePage),
): ClassRosterScreenProps["actions"] {
  return {
    loadEligibleStudents,
    addStudents: async () =>
      success({ classId: classContextMock.id, rosterVersion: 1, students: [] }),
    removeStudent: async () =>
      success({ classId: classContextMock.id, rosterVersion: 1, students: [] }),
  };
}

function emptyRoster(): ActiveRoster {
  return { classId: classContextMock.id, rosterVersion: 0, students: [] };
}

function renderScreen(
  actions: ClassRosterScreenProps["actions"] = createActions(),
  programs: ProgramDto[] = [program, secondProgram],
): void {
  render(
    <ClassRosterScreen
      actions={actions}
      classItem={classContextMock}
      initialRoster={emptyRoster()}
      programs={programs}
    />,
  );
}

describe("Student enrollment dialog", () => {
  afterEach(() => cleanup());

  it("AC-KL-002.01 applies program and cohort filters to the eligible student list", async () => {
    const user = userEvent.setup();

    const loadEligibleStudents = vi.fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>(
      async (filters: EligibleStudentQuery) => {
        const isSecondProgramYear =
          filters.programId === secondProgram.id && filters.cohortYear === 2025;

        const items = isSecondProgramYear ? [filteredStudent] : [student];

        return success({ ...eligiblePage, items });
      },
    );

    renderScreen(createActions(loadEligibleStudents));
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ });
    await user.selectOptions(screen.getByLabelText("Program Studi"), secondProgram.id);
    await user.clear(screen.getByLabelText("Tahun Angkatan"));
    await user.type(screen.getByLabelText("Tahun Angkatan"), "2025");
    await user.click(screen.getByRole("button", { name: "Terapkan filter" }));

    expect(await screen.findByRole("checkbox", { name: /052111001.*Dina Pertiwi/ })).toBeVisible();
    expect(loadEligibleStudents).toHaveBeenLastCalledWith({
      programId: secondProgram.id,
      cohortYear: 2025,
      page: 1,
      limit: 25,
    });
  });

  it("AC-KL-002.01 keeps the last submitted filters when paginating after editing filters", async () => {
    const user = userEvent.setup();

    const loadEligibleStudents = vi.fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>(
      async (filters: EligibleStudentQuery) =>
        success({ ...eligiblePage, page: filters.page ?? 1, total: 26 }),
    );

    renderScreen(createActions(loadEligibleStudents));
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ });
    await user.selectOptions(screen.getByLabelText("Program Studi"), secondProgram.id);
    await user.clear(screen.getByLabelText("Tahun Angkatan"));
    await user.type(screen.getByLabelText("Tahun Angkatan"), "2025");
    await user.click(screen.getByRole("button", { name: "Terapkan filter" }));
    await user.selectOptions(screen.getByLabelText("Program Studi"), "");
    await user.clear(screen.getByLabelText("Tahun Angkatan"));
    await user.click(screen.getByRole("button", { name: "Selanjutnya" }));

    expect(loadEligibleStudents).toHaveBeenLastCalledWith({
      programId: secondProgram.id,
      cohortYear: 2025,
      page: 2,
      limit: 25,
    });
  });

  it("AC-KL-002.01 retries page one when new filters fail from page two", async () => {
    const user = userEvent.setup();

    const loadEligibleStudents = vi
      .fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>()
      .mockResolvedValueOnce(success({ ...eligiblePage, page: 1, total: 26 }))
      .mockResolvedValueOnce(success({ ...eligiblePage, page: 2, total: 26 }))
      .mockResolvedValueOnce(
        failure<Page<StudentDto>>("INTERNAL_ERROR", "Pilihan mahasiswa belum dapat dimuat."),
      )
      .mockResolvedValueOnce(success({ ...eligiblePage, page: 1, total: 26 }));

    renderScreen(createActions(loadEligibleStudents));
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ });
    await user.click(screen.getByRole("button", { name: "Selanjutnya" }));
    expect(await screen.findByText("Halaman 2 dari 2")).toBeVisible();

    await user.selectOptions(screen.getByLabelText("Program Studi"), secondProgram.id);
    await user.clear(screen.getByLabelText("Tahun Angkatan"));
    await user.type(screen.getByLabelText("Tahun Angkatan"), "2025");
    await user.click(screen.getByRole("button", { name: "Terapkan filter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Pilihan mahasiswa belum dapat dimuat.",
    );

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ })).toBeVisible();
    expect(loadEligibleStudents).toHaveBeenLastCalledWith({
      programId: secondProgram.id,
      cohortYear: 2025,
      page: 1,
      limit: 25,
    });
  });

  it("announces loading while eligible students are being fetched", async () => {
    const user = userEvent.setup();

    let resolveLoad: ((page: Page<StudentDto>) => void) | undefined;

    const pendingLoad = new Promise<Page<StudentDto>>((resolve) => {
      resolveLoad = resolve;
    });

    const loadEligibleStudents = vi.fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>(
      async () => success(await pendingLoad),
    );

    renderScreen(createActions(loadEligibleStudents));
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    expect(screen.getByRole("status")).toHaveTextContent("Memuat pilihan mahasiswa...");

    if (!resolveLoad) throw new Error("Eligible student lookup must be pending.");

    resolveLoad(eligiblePage);
    expect(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ })).toBeVisible();
  });

  it("shows a clear empty result when filters match no eligible students", async () => {
    const user = userEvent.setup();

    const emptyPage: Page<StudentDto> = { items: [], page: 1, limit: 25, total: 0 };

    const loadEligibleStudents = vi.fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>(
      async () => success(emptyPage),
    );

    renderScreen(createActions(loadEligibleStudents));
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));

    expect(await screen.findByText("Tidak ada mahasiswa yang sesuai dengan filter.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Simpan pilihan" })).toBeDisabled();
  });

  it("AC-UI-001.09 finds an eligible student by name or NIM beyond the initial page", async () => {
    const user = userEvent.setup();

    const target: StudentDto = {
      ...student,
      id: "77777777-7777-4777-8777-777777777777",
      nim: "052111099",
      name: "Target Jauh",
    };

    const loadEligibleStudents = vi.fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>(
      async (filters: EligibleStudentQuery) => {
        if (filters.search === target.name || filters.search === target.nim) {
          return success({ items: [target], page: 1, limit: 25, total: 1 });
        }

        return success({ items: [student], page: 1, limit: 25, total: 26 });
      },
    );

    renderScreen(createActions(loadEligibleStudents));
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ });
    expect(screen.queryByRole("checkbox", { name: /052111099.*Target Jauh/ })).toBeNull();

    await user.type(screen.getByLabelText("Cari mahasiswa"), target.name);
    await user.click(screen.getByRole("button", { name: "Terapkan filter" }));

    expect(await screen.findByRole("checkbox", { name: /052111099.*Target Jauh/ })).toBeVisible();
    expect(loadEligibleStudents).toHaveBeenLastCalledWith({
      page: 1,
      limit: 25,
      programId: classContextMock.program.id,
      cohortYear: classContextMock.cohortYear,
      search: target.name,
    });

    await user.clear(screen.getByLabelText("Cari mahasiswa"));
    await user.type(screen.getByLabelText("Cari mahasiswa"), target.nim);
    await user.click(screen.getByRole("button", { name: "Terapkan filter" }));

    expect(await screen.findByRole("checkbox", { name: /052111099.*Target Jauh/ })).toBeVisible();
    expect(loadEligibleStudents).toHaveBeenLastCalledWith({
      page: 1,
      limit: 25,
      programId: classContextMock.program.id,
      cohortYear: classContextMock.cohortYear,
      search: target.nim,
    });
  });

  it("keeps the enrollment dialog open and offers retry after eligible students fail to load", async () => {
    const user = userEvent.setup();

    const loadEligibleStudents = vi
      .fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>()
      .mockResolvedValueOnce(
        failure<Page<StudentDto>>("INTERNAL_ERROR", "Pilihan mahasiswa belum dapat dimuat."),
      )
      .mockResolvedValueOnce(success(eligiblePage));

    renderScreen(createActions(loadEligibleStudents));
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Pilihan mahasiswa belum dapat dimuat.",
    );
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ })).toBeVisible();
    expect(screen.getByRole("dialog", { name: "Pilih mahasiswa" })).toBeVisible();
  });
});
