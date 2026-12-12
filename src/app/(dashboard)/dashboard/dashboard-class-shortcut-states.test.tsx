// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardClassShortcutCard } from "./dashboard-class-shortcut-card";
import {
  activeSemesterId,
  firstPageClasses,
  pickerOptions,
  renderCard,
  semesters,
  successfulLoad,
  targetClass,
} from "./dashboard-class-shortcut-test-fixtures";
import type { ClassShortcutLoader } from "./dashboard-class-shortcut-types";

type LoadResult = Awaited<ReturnType<ClassShortcutLoader>>;

describe("Dashboard class shortcut states", () => {
  afterEach(() => cleanup());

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

  it("AC-UI-001.04 hides old rows while a filter read is pending and keeps Buka tab disabled", async () => {
    const user = userEvent.setup();
    const navigate = vi.fn<(path: string) => void>();
    let resolvePending: ((value: LoadResult) => void) | undefined;

    const load = vi
      .fn<ClassShortcutLoader>()
      .mockResolvedValueOnce({
        ok: true,
        data: { ...pickerOptions, classes: { items: [targetClass], total: 1 } },
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePending = resolve;
          }),
      );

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
    await user.click(await within(dialog).findByRole("option", { name: targetClass.name }));

    const openTab = within(dialog).getByRole("button", { name: "Buka tab" });
    expect(openTab).toBeEnabled();

    const search = within(dialog).getByRole("combobox", { name: /Kelas dan angkatan/ });
    await user.type(search, "No match");

    expect(within(dialog).queryByRole("listbox")).toBeNull();
    expect(openTab).toBeDisabled();
    await user.click(openTab);
    expect(navigate).not.toHaveBeenCalled();

    await waitFor(() => expect(resolvePending).toBeDefined());
    resolvePending?.({
      ok: true,
      data: { classes: { items: [], total: 0 }, programs: [], courses: [] },
    });

    expect(
      await within(dialog).findByText("Tidak ada kelas yang cocok. Ubah filter atau kata kunci."),
    ).toBeVisible();
    expect(openTab).toBeDisabled();
  });

  it("AC-UI-001.04 clearing Semester during a pending read shows the semester prompt", async () => {
    const user = userEvent.setup();
    let resolvePending: ((value: LoadResult) => void) | undefined;

    const load = vi.fn<ClassShortcutLoader>(
      () =>
        new Promise((resolve) => {
          resolvePending = resolve;
        }),
    );

    renderCard(load);
    await user.click(screen.getByRole("button", { name: "Daftar Hadir Kuliah (DHK)" }));

    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByText("Memuat kelas...")).toBeVisible();

    await user.selectOptions(within(dialog).getByLabelText("Semester"), "");

    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "Pilih semester untuk mencari kelas.",
    );
    expect(within(dialog).getByRole("button", { name: "Buka tab" })).toBeDisabled();

    resolvePending?.({ ok: true, data: pickerOptions });
  });

  it("AC-UI-001.04 reports loading instead of old counts while a search is pending", async () => {
    const user = userEvent.setup();
    let resolvePending: ((value: LoadResult) => void) | undefined;

    const load = vi
      .fn<ClassShortcutLoader>()
      .mockResolvedValueOnce({ ok: true, data: pickerOptions })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePending = resolve;
          }),
      );

    renderCard(load);
    await user.click(screen.getByRole("button", { name: "Daftar Hadir Kuliah (DHK)" }));

    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("option", { name: firstPageClasses[0]?.name });

    await user.type(
      within(dialog).getByRole("combobox", { name: /Kelas dan angkatan/ }),
      "NO MATCH",
    );

    expect(within(dialog).getByRole("status")).toHaveTextContent("Memuat kelas...");
    expect(within(dialog).queryByText(/Menampilkan 25 dari 30 kelas/)).toBeNull();

    await waitFor(() => expect(resolvePending).toBeDefined());
    resolvePending?.({
      ok: true,
      data: { classes: { items: [], total: 0 }, programs: [], courses: [] },
    });

    expect(
      await within(dialog).findByText("Tidak ada kelas yang cocok. Ubah filter atau kata kunci."),
    ).toBeVisible();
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
    expect(within(failureDialog).getByLabelText("Semester")).toHaveValue(activeSemesterId);
    expect(within(failureDialog).getByRole("status")).toBeEmptyDOMElement();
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
});
