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
  loadError = null,
  programs = [program],
}: {
  actions?: ClassRosterScreenProps["actions"];
  initialRoster?: ActiveRoster;
  loadError?: string | null;
  programs?: ProgramDto[];
} = {}): void {
  render(
    <ClassRosterScreen
      actions={actions}
      classItem={classContextMock}
      initialRoster={initialRoster}
      loadError={loadError}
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
    expect(screen.getByText("Jumlah peserta aktif: 0")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Tambah Peserta" }));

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
    expect(screen.getByText("Jumlah peserta aktif: 2")).toBeVisible();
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

    await user.click(screen.getByRole("button", { name: "Tambah Peserta" }));
    await user.click(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ }));
    await user.click(screen.getByRole("button", { name: "Simpan pilihan" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mahasiswa terpilih sudah terdaftar di kelas. Muat ulang roster.",
    );
    expect(screen.getByRole("dialog", { name: "Tambah Peserta" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: /042111002.*Rani Putri/ })).toBeChecked();
  });

  it("AC-KL-002.03 confirms removal and updates the active roster", async () => {
    const user = userEvent.setup();
    const actions = createActions();
    renderScreen({ actions });

    const row = screen.getByRole("row", { name: /042111001.*Sarah Amanda/ });
    await user.click(within(row).getByRole("button", { name: /Keluarkan Sarah Amanda/ }));
    expect(screen.getByRole("dialog", { name: "Konfirmasi keluarkan peserta" })).toBeVisible();
    expect(screen.getByText(/Sarah Amanda.*042111001/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Konfirmasi keluarkan" }));

    expect(actions.removeStudent).toHaveBeenCalledWith(activeStudent.studentId);
    expect(screen.queryByRole("row", { name: /042111001.*Sarah Amanda/ })).not.toBeInTheDocument();
    expect(screen.getByText("Jumlah peserta aktif: 0")).toBeVisible();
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

    await user.click(screen.getByRole("button", { name: "Tambah Peserta" }));
    await user.click(await screen.findByRole("checkbox", { name: /042111002.*Rani Putri/ }));
    await user.click(screen.getByRole("button", { name: "Simpan pilihan" }));

    expect(screen.getByRole("row", { name: /042111001.*Sarah Amanda/ })).toBeVisible();
    expect(screen.getByRole("row", { name: /042111002.*Rani Putri/ })).toBeVisible();
    expect(screen.getByText("Jumlah peserta aktif: 2")).toBeVisible();
  });

  it("shows a loading error with a retry action instead of an empty roster", async () => {
    const user = userEvent.setup();

    const retry = vi.fn<() => void>();

    render(
      <ClassRosterScreen
        actions={createActions()}
        classItem={classContextMock}
        initialRoster={roster([])}
        loadError="Roster kelas belum dapat dimuat."
        onRetry={retry}
        programs={[program]}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Roster kelas belum dapat dimuat.");
    expect(screen.queryByText("Belum ada peserta kelas.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
