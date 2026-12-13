// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { ClassContext } from "@/modules/classes";
import type { Result } from "@/modules/shared";
import ClassLecturersLoading from "./loading";
import {
  createClassContext,
  firstLecturer,
  renderScreen,
  secondLecturer,
  thirdLecturer,
  toAssignment,
} from "./lecturer-assignment-test-fixtures";

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

afterEach(cleanup);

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

    await user.click(screen.getByRole("button", { name: "Tambah pengampu" }));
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

    await user.click(screen.getByRole("button", { name: "Tambah pengampu" }));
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

    await user.click(screen.getByRole("button", { name: "Tambah pengampu" }));

    expect(
      screen.getByText("Tidak ada dosen aktif yang sesuai dengan filter departemen."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tambahkan pilihan" }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  it("AC-KL-003.03 keeps removing an assigned Pengampu available when lookup fails", async () => {
    const user = userEvent.setup();

    const classItem = createClassContext({
      lecturers: [toAssignment(secondLecturer, "assignment-budi")],
    });

    renderScreen(classItem, [], "Koneksi layanan gagal.", {
      removeAssignment: async () => ({
        ok: true,
        data: { ...classItem, lecturers: [] },
      }),
    });

    expect(screen.getByRole("alert").textContent).toContain(
      "Daftar dosen aktif belum dapat dimuat.",
    );
    expect(screen.getByRole("button", { name: "Tambah pengampu" }).hasAttribute("disabled")).toBe(
      true,
    );

    const lecturersSection = screen.getByRole("region", { name: "Dosen Pengampu" });
    const removeButton = screen.getByRole("button", { name: "Hapus Dr. Budi dari penugasan" });

    expect(removeButton.hasAttribute("disabled")).toBe(false);
    await user.click(removeButton);
    await waitFor(() => expect(within(lecturersSection).queryByText("Dr. Budi")).toBeNull());
    expect(screen.getByRole("status").textContent).toContain("dihapus");
  });

  it("shows a loading state while class and lecturer choices are fetched", () => {
    render(<ClassLecturersLoading />);

    expect(screen.getByLabelText("Memuat penugasan dosen").getAttribute("aria-busy")).toBe("true");
  });

  it("AC-UI-001.09 aligns the lecturer tab with the mockup header, split panels, and summary", () => {
    renderScreen(
      createClassContext({
        pjmk: toAssignment(firstLecturer, "assignment-pjmk"),
        lecturers: [toAssignment(secondLecturer, "assignment-budi")],
      }),
    );

    expect(screen.getByRole("heading", { name: "Penugasan Dosen" })).toBeVisible();
    expect(screen.getByText("Kelas / S2 - MIKG - 2026")).toBeVisible();
    expect(screen.getByRole("link", { name: "Dosen" })).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" }),
    ).toBeVisible();
    expect(screen.getByRole("region", { name: "Dosen Pengampu" })).toBeVisible();
    expect(screen.getByText("1 dari 1")).toBeVisible();
    expect(screen.getByText("Dosen pengampu = Dosen penguji")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tambah pengampu" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Ringkasan penugasan kelas" })).toBeVisible();
    expect(screen.getByText("Dosen PJMK")).toBeVisible();
    expect(screen.getByText("Dosen Pengampu (sekaligus Penguji)")).toBeVisible();
    expect(screen.getByRole("button", { name: "Simpan penugasan" })).toBeVisible();
  });
});
