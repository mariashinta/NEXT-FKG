// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardClassShortcutCard } from "./dashboard-class-shortcut-card";
import {
  activeSemesterId,
  firstPageClasses,
  pickerOptions,
  renderCard,
  sameYearSemesters,
  semesters,
  successfulLoad,
  targetClass,
} from "./dashboard-class-shortcut-test-fixtures";
import {
  classShortcutDefinitions,
  latestActiveSemesterId,
  type ClassShortcutLoader,
} from "./dashboard-class-shortcut-types";

describe("Dashboard class shortcuts", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.04 selects the latest active semester and lists every shortcut", () => {
    expect(latestActiveSemesterId(semesters)).toBe(activeSemesterId);
    expect(latestActiveSemesterId(sameYearSemesters)).toBe(sameYearSemesters[0]?.id);
    expect(
      latestActiveSemesterId(semesters.map((semester) => ({ ...semester, active: false }))),
    ).toBe("");

    renderCard();

    for (const { label } of classShortcutDefinitions) {
      expect(screen.getByRole("button", { name: label })).toBeVisible();
    }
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
    expect(navigate).toHaveBeenCalledWith(`/kelas/${targetClass.id}/dhk`);

    await user.selectOptions(
      within(dialog).getByLabelText("Program studi"),
      "30000000-0000-4000-8000-000000000003",
    );

    expect(openTab).toBeDisabled();
    expect(search).toHaveValue("2098");
  });

  it.each([
    { label: "Daftar Hadir Kuliah (DHK)", expectedTab: "dhk" },
    { label: "Daftar Hadir Ujian dan Nilai (DHUN)", expectedTab: "dhu" },
    { label: "Input Nilai", expectedTab: "nilai" },
    { label: "Riwayat Arsip Kelas", expectedTab: "arsip" },
  ])("AC-UI-001.04 opens $label for the selected class ID", async ({ expectedTab, label }) => {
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

    expect(navigate).toHaveBeenCalledWith(`/kelas/${targetClass.id}/${expectedTab}`);
  });
});
