// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { ComponentProps } from "react";
import type { ClassContext } from "@/modules/classes";
import type { LecturerDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import ClassLecturersLoading from "./loading";
import { LecturerAssignmentScreen } from "./lecturer-assignment-screen";

type AssignmentActions = ComponentProps<typeof LecturerAssignmentScreen>["actions"];

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

afterEach(cleanup);

const firstLecturer: LecturerDto = {
  id: "lecturer-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  nip: "19800001",
  name: "Dr. Sari",
  department: "Konservasi Gigi",
  active: true,
};

const secondLecturer: LecturerDto = {
  ...firstLecturer,
  id: "lecturer-2",
  nip: "19800002",
  name: "Dr. Budi",
  department: "Ortodonsia",
};

const thirdLecturer: LecturerDto = {
  ...firstLecturer,
  id: "lecturer-3",
  nip: "19800003",
  name: "Dr. Maya",
  department: "Ortodonsia",
};

function createClassContext(overrides: Partial<ClassContext> = {}): ClassContext {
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

function toAssignment(lecturer: LecturerDto, assignmentId: string) {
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

function renderScreen(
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
      classItem={classItem}
      eligibleLecturers={eligibleLecturers}
      eligibleLecturersError={eligibleLecturersError}
      actions={actions}
    />,
  );
}

function createDeferred<T>(): Deferred<T> {
  let resolveDeferred: (value: T) => void = () => {};

  const promise = new Promise<T>((resolve) => {
    resolveDeferred = resolve;
  });

  return { promise, resolve: resolveDeferred };
}

describe("LecturerAssignmentScreen", () => {
  it("AC-KL-003.01 filters by department and shows the selected PJMK", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.selectOptions(screen.getByLabelText("Filter departemen PJMK"), "Ortodonsia");
    expect(
      within(screen.getByLabelText("Pilih dosen PJMK")).queryByRole("option", {
        name: /Dr\. Sari/,
      }),
    ).toBeNull();
    await user.selectOptions(screen.getByLabelText("Pilih dosen PJMK"), "lecturer-2");
    await user.click(screen.getByRole("button", { name: "Simpan penugasan" }));

    const pjmkSection = screen.getByRole("region", {
      name: "Penanggung Jawab Mata Kuliah (PJMK)",
    });

    expect(within(pjmkSection).getByText("Dr. Budi")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("PJMK");
  });

  it("AC-KL-003.01 disables saving until an eligible PJMK is selected", async () => {
    const user = userEvent.setup();
    renderScreen();

    const saveButton = screen.getByRole("button", { name: "Simpan penugasan" });
    expect(saveButton.hasAttribute("disabled")).toBe(true);

    await user.selectOptions(screen.getByLabelText("Pilih dosen PJMK"), "lecturer-1");

    expect(saveButton.hasAttribute("disabled")).toBe(false);
  });

  it("disables PJMK selectors while a save is pending", async () => {
    const user = userEvent.setup();
    const delayedSave = createDeferred<Result<ClassContext>>();

    const classItem = createClassContext({
      pjmk: toAssignment(firstLecturer, "assignment-pjmk"),
    });

    renderScreen(classItem, [firstLecturer, secondLecturer], undefined, {
      setPjmk: async () => delayedSave.promise,
    });

    await user.selectOptions(screen.getByLabelText("Pilih dosen PJMK"), "lecturer-2");
    await user.click(screen.getByRole("button", { name: "Simpan penugasan" }));

    const departmentSelector = screen.getByLabelText("Filter departemen PJMK");
    const lecturerSelector = screen.getByLabelText("Pilih dosen PJMK");
    expect(departmentSelector.hasAttribute("disabled")).toBe(true);
    expect(lecturerSelector.hasAttribute("disabled")).toBe(true);

    delayedSave.resolve({ ok: true, data: classItem });
    await waitFor(() => {
      expect(departmentSelector.hasAttribute("disabled")).toBe(false);
      expect(lecturerSelector.hasAttribute("disabled")).toBe(false);
    });
  });

  it("disables Pengampu checkboxes while an add action is pending", async () => {
    const user = userEvent.setup();
    const delayedAdd = createDeferred<Result<ClassContext>>();
    renderScreen(createClassContext(), [firstLecturer], undefined, {
      addLecturers: async () => delayedAdd.promise,
    });

    await user.click(screen.getByRole("button", { name: "Tambah Dosen Pengampu" }));
    const checkbox = screen.getByRole("checkbox", { name: /Dr\. Sari/ });
    await user.click(checkbox);
    await user.click(screen.getByRole("button", { name: "Tambahkan pilihan" }));

    expect(checkbox.hasAttribute("disabled")).toBe(true);

    delayedAdd.resolve({
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Permintaan tidak valid." },
    });
    await waitFor(() => expect(checkbox.hasAttribute("disabled")).toBe(false));
  });

  it("AC-KL-003.02 adds multiple Pengampu selected from a department", async () => {
    const user = userEvent.setup();
    renderScreen(
      createClassContext({
        pjmk: {
          assignmentId: "assignment-pjmk",
          lecturer: {
            id: firstLecturer.id,
            nip: firstLecturer.nip,
            name: firstLecturer.name,
            department: firstLecturer.department,
          },
        },
      }),
    );

    await user.click(screen.getByRole("button", { name: "Tambah Dosen Pengampu" }));
    await user.selectOptions(screen.getByLabelText("Filter departemen pengampu"), "Ortodonsia");
    expect(screen.queryByRole("checkbox", { name: /Dr\. Sari/ })).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: /Dr\. Budi/ }));
    await user.click(screen.getByRole("checkbox", { name: /Dr\. Maya/ }));
    await user.click(screen.getByRole("button", { name: "Tambahkan pilihan" }));

    const lecturersSection = screen.getByRole("region", { name: "Dosen Pengampu" });
    expect(within(lecturersSection).getByText("Dr. Budi")).toBeTruthy();
    expect(within(lecturersSection).getByText("Dr. Maya")).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" }).textContent,
    ).toContain("Dr. Sari");
  });

  it("AC-KL-003.03 removes one Pengampu and updates the list immediately", async () => {
    const user = userEvent.setup();
    renderScreen(
      createClassContext({
        lecturers: [
          {
            assignmentId: "assignment-budi",
            lecturer: {
              id: secondLecturer.id,
              nip: secondLecturer.nip,
              name: secondLecturer.name,
              department: secondLecturer.department,
            },
          },
          {
            assignmentId: "assignment-maya",
            lecturer: {
              id: thirdLecturer.id,
              nip: thirdLecturer.nip,
              name: thirdLecturer.name,
              department: thirdLecturer.department,
            },
          },
        ],
      }),
    );

    await user.click(screen.getByRole("button", { name: "Hapus Dr. Budi dari penugasan" }));

    const lecturersSection = screen.getByRole("region", { name: "Dosen Pengampu" });
    expect(within(lecturersSection).queryByText("Dr. Budi")).toBeNull();
    expect(within(lecturersSection).getByText("Dr. Maya")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("dihapus");
  });

  it("AC-KL-003.04 uses Pengampu as examiners without a separate examiner list", () => {
    renderScreen(
      createClassContext({
        lecturers: [
          {
            assignmentId: "assignment-budi",
            lecturer: {
              id: secondLecturer.id,
              nip: secondLecturer.nip,
              name: secondLecturer.name,
              department: secondLecturer.department,
            },
          },
        ],
      }),
    );

    expect(screen.getByRole("region", { name: "Dosen Pengampu" }).textContent).toContain(
      "Dr. Budi",
    );
    expect(screen.queryByRole("heading", { name: "Dosen Penguji" })).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Dosen Pengampu" })).getByText(
        /Dosen pengampu otomatis bertindak sebagai dosen penguji/,
      ),
    ).toBeTruthy();
  });

  it("shows an empty choice state when no active lecturer matches the department", async () => {
    const user = userEvent.setup();
    renderScreen(createClassContext(), []);

    await user.click(screen.getByRole("button", { name: "Tambah Dosen Pengampu" }));

    expect(
      screen.getByText("Tidak ada dosen aktif yang sesuai dengan filter departemen."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tambahkan pilihan" }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  it("shows an error when the eligible lecturer list cannot load", () => {
    renderScreen(createClassContext(), [], "Koneksi layanan gagal.");

    expect(screen.getByRole("alert").textContent).toContain(
      "Daftar dosen aktif belum dapat dimuat.",
    );
    expect(
      screen.getByRole("button", { name: "Tambah Dosen Pengampu" }).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("shows a loading state while class and lecturer choices are fetched", () => {
    render(<ClassLecturersLoading />);

    expect(screen.getByLabelText("Memuat penugasan dosen").getAttribute("aria-busy")).toBe("true");
  });
});
