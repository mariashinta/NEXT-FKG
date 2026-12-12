// @vitest-environment jsdom

import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  activeSemesterId,
  firstPageClasses,
  pickerOptions,
  renderCard,
  semesters,
  targetClass,
} from "./dashboard-class-shortcut-test-fixtures";
import type { ClassShortcutLoader } from "./dashboard-class-shortcut-types";

describe("Dashboard class shortcut filter state", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.04 preserves valid dependent selections across scope changes", async () => {
    const user = userEvent.setup();
    const load = vi.fn<ClassShortcutLoader>(async () => ({ ok: true, data: pickerOptions }));

    renderCard(load);
    await user.click(screen.getByRole("button", { name: "Daftar Hadir Kuliah (DHK)" }));

    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("option", { name: firstPageClasses[0]?.name });

    const program = within(dialog).getByLabelText("Program studi");
    const course = within(dialog).getByLabelText("Mata kuliah");
    const semester = within(dialog).getByLabelText("Semester");

    await user.selectOptions(program, targetClass.programId);
    await waitFor(() =>
      expect(load).toHaveBeenLastCalledWith({
        semesterId: activeSemesterId,
        programId: targetClass.programId,
      }),
    );

    await user.selectOptions(course, targetClass.courseId);
    await waitFor(() =>
      expect(load).toHaveBeenLastCalledWith({
        semesterId: activeSemesterId,
        programId: targetClass.programId,
        courseId: targetClass.courseId,
      }),
    );

    await user.selectOptions(semester, semesters[1]?.id ?? "");
    await waitFor(() =>
      expect(load).toHaveBeenLastCalledWith({
        semesterId: semesters[1]?.id,
        programId: targetClass.programId,
        courseId: targetClass.courseId,
      }),
    );

    expect(program).toHaveValue(targetClass.programId);
    expect(course).toHaveValue(targetClass.courseId);

    await user.selectOptions(program, "");
    await waitFor(() =>
      expect(load).toHaveBeenLastCalledWith({
        semesterId: semesters[1]?.id,
        courseId: targetClass.courseId,
      }),
    );

    expect(course).toHaveValue(targetClass.courseId);
  });

  it("AC-UI-001.04 clears dependent selections absent from the new options", async () => {
    const user = userEvent.setup();
    const otherSemesterId = semesters[2]?.id ?? "";
    const otherProgramId = pickerOptions.programs[1]?.id ?? "";

    const otherCourse = {
      id: "30000000-0000-4000-8000-000000000004",
      code: "PICK602",
      name: "Kelas Lain",
    };

    const load = vi.fn<ClassShortcutLoader>(async (filters) => {
      if (filters.semesterId === otherSemesterId) {
        return { ok: true, data: { ...pickerOptions, programs: [], courses: [] } };
      }

      if (filters.programId === otherProgramId) {
        return { ok: true, data: { ...pickerOptions, courses: [otherCourse] } };
      }

      return { ok: true, data: pickerOptions };
    });

    renderCard(load);
    await user.click(screen.getByRole("button", { name: "Daftar Hadir Kuliah (DHK)" }));

    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("option", { name: firstPageClasses[0]?.name });

    const program = within(dialog).getByLabelText("Program studi");
    const course = within(dialog).getByLabelText("Mata kuliah");
    const semester = within(dialog).getByLabelText("Semester");

    await user.selectOptions(program, targetClass.programId);
    await user.selectOptions(course, targetClass.courseId);
    await waitFor(() => expect(course).toHaveValue(targetClass.courseId));

    await user.selectOptions(program, otherProgramId);
    await waitFor(() =>
      expect(load).toHaveBeenLastCalledWith({
        semesterId: activeSemesterId,
        programId: otherProgramId,
      }),
    );

    expect(program).toHaveValue(otherProgramId);
    expect(course).toHaveValue("");

    await user.selectOptions(semester, otherSemesterId);
    await waitFor(() => expect(load).toHaveBeenLastCalledWith({ semesterId: otherSemesterId }));

    expect(program).toHaveValue("");
    expect(course).toHaveValue("");
  });
});
