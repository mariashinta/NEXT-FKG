// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClassPickerOptions } from "@/modules/classes";
import type { SemesterDto } from "@/modules/master-data";
import { DashboardClassShortcutCard } from "./dashboard-class-shortcut-card";
import {
  classShortcutDefinitions,
  classShortcutPath,
  latestActiveSemesterId,
  type ClassShortcutLoader,
} from "./dashboard-class-shortcut-types";

const timestamp = "2026-12-11T08:42:00.000Z";

const semesters: SemesterDto[] = [
  {
    id: "20000000-0000-4000-8000-000000000002",
    startYear: 2027,
    endYear: 2028,
    term: "Ganjil",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "20000000-0000-4000-8000-000000000001",
    startYear: 2026,
    endYear: 2027,
    term: "Ganjil",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    startYear: 2025,
    endYear: 2026,
    term: "Genap",
    active: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

const activeSemesterId = semesters[0]?.id ?? "";

const targetClass = {
  id: "40000000-0000-4000-8000-000000000031",
  name: "ZZZ - PICKER - TARGET",
  cohortYear: 2098,
  programId: "30000000-0000-4000-8000-000000000001",
  courseId: "30000000-0000-4000-8000-000000000002",
};

const firstPageClasses = Array.from({ length: 25 }, (_, index) => ({
  id: `40000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  name: `S2 - PICKER - ${String(index + 1).padStart(2, "0")}`,
  cohortYear: 2026,
  programId: targetClass.programId,
  courseId: targetClass.courseId,
}));

const pickerOptions: ClassPickerOptions = {
  classes: { items: firstPageClasses, total: 30 },
  programs: [
    { id: targetClass.programId, code: "S2-PICKER", name: "Magister Picker" },
    {
      id: "30000000-0000-4000-8000-000000000003",
      code: "PPDGS-PICKER",
      name: "PPDGS Picker",
    },
  ],
  courses: [{ id: targetClass.courseId, code: "PICK601", name: "Pemilihan Kelas" }],
};

function successfulLoad(options: ClassPickerOptions = pickerOptions) {
  return vi.fn<ClassShortcutLoader>(async () => ({ ok: true, data: options }));
}

function renderCard(
  load = successfulLoad(),
  semestersError: string | null = null,
  defaultSemesterId = activeSemesterId,
) {
  render(
    <DashboardClassShortcutCard
      defaultSemesterId={defaultSemesterId}
      load={load}
      navigate={vi.fn<(path: string) => void>()}
      semesters={semesters}
      semestersError={semestersError}
    />,
  );
}

describe("Dashboard class shortcuts", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.04 selects the latest active semester and lists every shortcut", () => {
    expect(latestActiveSemesterId(semesters)).toBe(activeSemesterId);
    expect(
      latestActiveSemesterId(semesters.map((semester) => ({ ...semester, active: false }))),
    ).toBe("");

    renderCard();

    for (const { label } of classShortcutDefinitions) {
      expect(screen.getByRole("button", { name: label })).toBeVisible();
    }
  });

  it("AC-UI-001.04 shows Pilih semester when no active semester exists", async () => {
    const user = userEvent.setup();
    const load = successfulLoad();

    renderCard(load, null, "");
    await user.click(screen.getByRole("button", { name: "Riwayat Arsip Kelas" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Semester")).toHaveValue("");
    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "Pilih semester untuk mencari kelas.",
    );
    expect(within(dialog).getByRole("button", { name: "Buka tab" })).toBeDisabled();
    expect(load).not.toHaveBeenCalled();
  });

  it("AC-UI-001.04 opens the shared picker with the active semester and clears it on cancel", async () => {
    const user = userEvent.setup();
    const load = successfulLoad();
    renderCard(load);

    await user.click(screen.getByRole("button", { name: "Daftar Hadir Kuliah (DHK)" }));

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Daftar Hadir Kuliah (DHK)" }),
    ).toBeVisible();
    expect(within(dialog).getByLabelText("Semester")).toHaveValue(activeSemesterId);
    expect(within(dialog).getByRole("button", { name: "Buka tab" })).toBeDisabled();

    expect(load).toHaveBeenCalledWith({ semesterId: activeSemesterId });
    expect(
      await within(dialog).findByRole("option", { name: firstPageClasses[0]?.name }),
    ).toBeVisible();
    expect(within(dialog).getByRole("option", { name: /Magister Picker/ })).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-UI-001.04 searches beyond the first page, selects by keyboard, and clears a stale class when filters change", async () => {
    const user = userEvent.setup();
    const navigate = vi.fn<(path: string) => void>();

    const load = vi.fn<ClassShortcutLoader>(async (filters) => {
      if (filters.query === "2098") {
        return {
          ok: true,
          data: { ...pickerOptions, classes: { items: [targetClass], total: 1 } },
        };
      }

      return { ok: true, data: pickerOptions };
    });

    render(
      <DashboardClassShortcutCard
        defaultSemesterId={activeSemesterId}
        load={load}
        navigate={navigate}
        semesters={semesters}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Daftar Hadir Kuliah (DHK)" }));
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("option", { name: firstPageClasses[0]?.name });

    const search = within(dialog).getByRole("combobox", {
      name: /Kelas dan angkatan/,
    });

    await user.type(search, "2098");

    expect(await within(dialog).findByText("1 kelas ditemukan.")).toBeVisible();
    expect(load).toHaveBeenCalledWith({ semesterId: activeSemesterId, query: "2098" });
    expect(within(dialog).getByRole("option", { name: targetClass.name })).toBeVisible();

    await user.keyboard("{ArrowDown}{Enter}");
    expect(search).toHaveValue(targetClass.name);
    expect(within(dialog).queryByRole("listbox")).toBeNull();

    const openTab = within(dialog).getByRole("button", { name: "Buka tab" });
    expect(openTab).toBeEnabled();

    await user.click(openTab);
    expect(navigate).toHaveBeenCalledWith(classShortcutPath("dhk", targetClass.id));

    await user.selectOptions(
      within(dialog).getByLabelText("Program studi"),
      "30000000-0000-4000-8000-000000000003",
    );

    expect(openTab).toBeDisabled();
    expect(search).toHaveValue("2098");
  });

  it("AC-UI-001.04 explains empty results and load failures while keeping the open action disabled", async () => {
    const user = userEvent.setup();

    const emptyLoad = successfulLoad({
      classes: { items: [], total: 0 },
      programs: pickerOptions.programs,
      courses: pickerOptions.courses,
    });

    renderCard(emptyLoad);
    await user.click(screen.getByRole("button", { name: "Input Nilai" }));
    const emptyDialog = screen.getByRole("dialog");

    expect(
      await within(emptyDialog).findByText(
        "Tidak ada kelas yang cocok. Ubah filter atau kata kunci.",
      ),
    ).toBeVisible();
    expect(within(emptyDialog).getByRole("button", { name: "Buka tab" })).toBeDisabled();

    cleanup();

    const failingLoad = vi.fn<ClassShortcutLoader>(async () => ({
      ok: false,
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Pilihan kelas belum dapat dimuat. Coba lagi.",
      },
    }));

    renderCard(failingLoad);
    await user.click(screen.getByRole("button", { name: "Riwayat Arsip Kelas" }));
    const failureDialog = screen.getByRole("dialog");

    expect(await within(failureDialog).findByRole("alert")).toHaveTextContent(
      "Pilihan kelas belum dapat dimuat. Coba lagi.",
    );
    expect(within(failureDialog).getByRole("button", { name: "Buka tab" })).toBeDisabled();

    await user.click(within(failureDialog).getByRole("button", { name: "Coba lagi" }));
    expect(failingLoad).toHaveBeenCalledTimes(2);
  });

  it("AC-UI-001.04 explains a semester read failure inside the dialog", async () => {
    const user = userEvent.setup();
    const load = successfulLoad();

    renderCard(load, "Daftar semester belum dapat dimuat.");

    await user.click(screen.getByRole("button", { name: "Daftar Hadir Ujian dan Nilai (DHUN)" }));
    const dialog = screen.getByRole("dialog");

    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "Daftar semester belum dapat dimuat.",
    );
    expect(within(dialog).getByRole("button", { name: "Buka tab" })).toBeDisabled();
    expect(load).not.toHaveBeenCalled();
  });

  it.each(classShortcutDefinitions)(
    "AC-UI-001.04 opens $label for the selected class ID",
    async ({ key, label }) => {
      const user = userEvent.setup();
      const navigate = vi.fn<(path: string) => void>();

      render(
        <DashboardClassShortcutCard
          defaultSemesterId={activeSemesterId}
          load={successfulLoad({
            ...pickerOptions,
            classes: { items: [targetClass], total: 1 },
          })}
          navigate={navigate}
          semesters={semesters}
        />,
      );

      await user.click(screen.getByRole("button", { name: label }));
      const dialog = screen.getByRole("dialog");
      await user.click(await within(dialog).findByRole("option", { name: targetClass.name }));
      await user.click(within(dialog).getByRole("button", { name: "Buka tab" }));

      expect(navigate).toHaveBeenCalledWith(classShortcutPath(key, targetClass.id));
    },
  );
});
