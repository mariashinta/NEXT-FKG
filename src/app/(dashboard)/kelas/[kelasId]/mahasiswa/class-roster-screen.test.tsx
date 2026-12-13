// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { ActiveRoster, RosterMember } from "@/modules/classes";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import type { Page } from "@/modules/shared";
import type { ClassRosterScreenProps } from "./class-roster-screen";
import { ClassRosterScreen } from "./class-roster-screen";

const timestamp = "2026-12-01T02:00:00Z";

const activeStudent: RosterMember = {
  studentId: "11111111-1111-4111-8111-111111111111",
  nim: "042111001",
  name: "Sarah Amanda",
  programName: classContextMock.program.name,
  cohortYear: classContextMock.cohortYear,
  status: "aktif",
};

const eligibleStudent: StudentDto = {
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

function roster(students: RosterMember[], rosterVersion = 1): ActiveRoster {
  return { classId: classContextMock.id, rosterVersion, students };
}

const eligiblePage: Page<StudentDto> = {
  items: [eligibleStudent],
  page: 1,
  limit: 25,
  total: 1,
};

function createActions(
  overrides: Partial<ClassRosterScreenProps["actions"]> = {},
): ClassRosterScreenProps["actions"] {
  return {
    loadEligibleStudents: vi.fn<ClassRosterScreenProps["actions"]["loadEligibleStudents"]>(
      async () => success(eligiblePage),
    ),
    addStudents: vi.fn<ClassRosterScreenProps["actions"]["addStudents"]>(async () =>
      success(
        roster(
          [
            activeStudent,
            {
              studentId: eligibleStudent.id,
              nim: eligibleStudent.nim,
              name: eligibleStudent.name,
            },
          ],
          2,
        ),
      ),
    ),
    removeStudent: vi.fn<ClassRosterScreenProps["actions"]["removeStudent"]>(async () =>
      success(roster([], 2)),
    ),
    ...overrides,
  };
}

function renderScreen({
  actions = createActions(),
  initialRoster = roster([activeStudent]),
  programs = [program],
}: {
  actions?: ClassRosterScreenProps["actions"];
  initialRoster?: ActiveRoster;
  programs?: ProgramDto[];
} = {}): void {
  render(
    <ClassRosterScreen
      actions={actions}
      classItem={classContextMock}
      initialRoster={initialRoster}
      programs={programs}
    />,
  );
}

describe("Class roster screen", () => {
  afterEach(() => cleanup());

  it("AC-KL-002.01 filters eligible students by program and cohort year, then registers the selection", async () => {
    const user = userEvent.setup();
    const actions = createActions();
    renderScreen({ actions, initialRoster: roster([]) });

    expect(screen.getByRole("link", { name: "Mahasiswa" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("0 dari 30 mahasiswa")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));

    expect(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ })).toBeVisible();
    expect(actions.loadEligibleStudents).toHaveBeenCalledWith({
      programId: classContextMock.program.id,
      cohortYear: classContextMock.cohortYear,
      page: 1,
      limit: 25,
    });

    await user.click(screen.getByRole("checkbox", { name: /042111002.*Rani Putri/ }));
    await user.click(screen.getByRole("button", { name: "Simpan pilihan" }));

    expect(actions.addStudents).toHaveBeenCalledWith([eligibleStudent.id]);
    expect(screen.getByRole("row", { name: /042111002.*Rani Putri/ })).toBeVisible();
    expect(screen.getByText("2 dari 30 mahasiswa")).toBeVisible();
  });

  it("AC-KL-002.02 keeps the selection open and explains a stale duplicate conflict", async () => {
    const user = userEvent.setup();

    const actions = createActions({
      addStudents: vi.fn<ClassRosterScreenProps["actions"]["addStudents"]>(async () =>
        failure(
          "STUDENT_ALREADY_ENROLLED",
          "Mahasiswa terpilih sudah terdaftar di kelas. Muat ulang roster.",
        ),
      ),
    });

    renderScreen({ actions });

    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    await user.click(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ }));
    await user.click(screen.getByRole("button", { name: "Simpan pilihan" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mahasiswa terpilih sudah terdaftar di kelas. Muat ulang roster.",
    );
    expect(screen.getByRole("dialog", { name: "Pilih mahasiswa" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: /042111002.*Rani Putri/ })).toBeChecked();
  });

  it("AC-KL-002.03 confirms removal and updates the active roster", async () => {
    const user = userEvent.setup();
    const actions = createActions();
    renderScreen({ actions });

    const row = screen.getByRole("row", { name: /042111001.*Sarah Amanda/ });
    await user.click(within(row).getByRole("button", { name: /Hapus Sarah Amanda/ }));
    const confirmation = screen.getByRole("dialog", { name: "Hapus peserta dari kelas" });

    expect(confirmation).toBeVisible();
    expect(confirmation).toHaveTextContent("Sarah Amanda");
    expect(confirmation).toHaveTextContent("042111001");
    expect(confirmation).toHaveTextContent(
      "Riwayat nilai tetap tersimpan. Dokumen yang dibuat ulang mengikuti daftar peserta terbaru.",
    );

    await user.click(screen.getByRole("button", { name: "Hapus dari kelas" }));

    expect(actions.removeStudent).toHaveBeenCalledWith(activeStudent.studentId);
    expect(screen.queryByRole("row", { name: /042111001.*Sarah Amanda/ })).not.toBeInTheDocument();
    expect(screen.getByText("0 dari 30 mahasiswa")).toBeVisible();
    expect(screen.getByText("Belum ada peserta kelas.")).toBeVisible();
  });

  it("AC-KL-002.04 shows the latest roster count and list returned after an enrollment", async () => {
    const user = userEvent.setup();

    const latestRoster = roster(
      [
        activeStudent,
        { studentId: eligibleStudent.id, nim: eligibleStudent.nim, name: eligibleStudent.name },
      ],
      3,
    );

    const actions = createActions({
      addStudents: vi.fn<ClassRosterScreenProps["actions"]["addStudents"]>(async () =>
        success(latestRoster),
      ),
    });

    renderScreen({ actions });

    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));
    await user.click(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ }));
    await user.click(screen.getByRole("button", { name: "Simpan pilihan" }));

    expect(screen.getByRole("row", { name: /042111001.*Sarah Amanda/ })).toBeVisible();
    expect(screen.getByRole("row", { name: /042111002.*Rani Putri/ })).toBeVisible();
    expect(screen.getByText("2 dari 30 mahasiswa")).toBeVisible();
  });

  it("AC-UI-001.09 aligns the participant tab with the mockup toolbar, table, and dialog", async () => {
    const user = userEvent.setup();
    renderScreen({ initialRoster: roster([activeStudent]) });

    expect(screen.getByRole("heading", { name: "Mahasiswa Peserta" })).toBeVisible();
    expect(screen.getByText("Kelas / S2 - MIKG - 2026")).toBeVisible();
    expect(screen.getByRole("link", { name: /Rincian kelas/ })).toHaveAttribute(
      "href",
      `/kelas/${classContextMock.id}`,
    );
    expect(screen.getByRole("link", { name: "Mahasiswa" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("1 dari 30 mahasiswa")).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "Cari nama atau NIM" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Muat ulang" })).toBeVisible();

    const rosterTable = screen.getByRole("table", { name: "Daftar peserta kelas" });

    const rosterHeaders = within(rosterTable)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);

    expect(rosterHeaders).toEqual([
      "NIM",
      "Nama mahasiswa",
      "Program studi",
      "Angkatan",
      "Status",
      "Aksi",
    ]);

    await user.click(screen.getByRole("button", { name: "Tambah peserta" }));

    const dialog = screen.getByRole("dialog", { name: "Pilih mahasiswa" });
    const eligibleTable = within(dialog).getByRole("table", { name: "Pilihan mahasiswa" });

    const eligibleHeaders = within(eligibleTable)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);

    expect(within(dialog).getByRole("combobox", { name: "Program Studi" })).toBeVisible();
    expect(within(dialog).getByRole("spinbutton", { name: "Tahun Angkatan" })).toBeVisible();
    expect(eligibleHeaders).toEqual(["Pilih", "NIM", "Nama mahasiswa", "Prodi", "Angkatan"]);
    expect(dialog).toHaveTextContent(
      "Gunakan filter prodi dan tahun angkatan untuk mempermudah pemilihan mahasiswa peserta.",
    );
  });

  it("AC-UI-001.09 shows each participant programme, cohort, and status", () => {
    const otherProgramStudent: RosterMember = {
      studentId: "55555555-5555-4555-8555-555555555555",
      nim: "052111010",
      name: "Dina Pertiwi",
      programName: "Doktor Ilmu Kedokteran Gigi",
      cohortYear: 2025,
      status: "cuti",
    };

    renderScreen({ initialRoster: roster([activeStudent, otherProgramStudent]) });

    const table = screen.getByRole("table", { name: "Daftar peserta kelas" });

    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);

    expect(headers).toEqual([
      "NIM",
      "Nama mahasiswa",
      "Program studi",
      "Angkatan",
      "Status",
      "Aksi",
    ]);

    const otherRow = within(table).getByRole("row", { name: /052111010/ });

    expect(within(otherRow).getByText("Doktor Ilmu Kedokteran Gigi")).toBeVisible();
    expect(within(otherRow).getByText("2025")).toBeVisible();
    expect(within(otherRow).getByText("Cuti")).toBeVisible();

    const firstRow = within(table).getByRole("row", { name: /042111001/ });

    expect(within(firstRow).getByText(classContextMock.program.name)).toBeVisible();
    expect(within(firstRow).getByText(String(classContextMock.cohortYear))).toBeVisible();
    expect(within(firstRow).getByText("Aktif")).toBeVisible();
  });

  it("AC-UI-001.09 filters the roster from the search field by name or NIM", async () => {
    const user = userEvent.setup();

    const secondStudent: RosterMember = {
      studentId: "33333333-3333-4333-8333-333333333333",
      nim: "042111003",
      name: "Rani Putri",
    };

    renderScreen({ initialRoster: roster([activeStudent, secondStudent]) });

    await user.type(screen.getByRole("searchbox", { name: "Cari nama atau NIM" }), "rani");

    expect(screen.queryByRole("row", { name: /Sarah Amanda/ })).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Rani Putri/ })).toBeVisible();
    expect(screen.getByText("1 dari 2 mahasiswa")).toBeVisible();

    await user.clear(screen.getByRole("searchbox", { name: "Cari nama atau NIM" }));

    expect(screen.getByRole("row", { name: /Sarah Amanda/ })).toBeVisible();
    expect(screen.getByText("2 mahasiswa")).toBeVisible();
  });
});
