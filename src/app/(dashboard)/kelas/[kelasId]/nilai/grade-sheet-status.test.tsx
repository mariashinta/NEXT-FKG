// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeRow, GradeSheet } from "@/modules/grades";
import { success } from "@/modules/shared";
import type { GradeStatusSaveHandler } from "./grade-sheet-types";
import { GradeSheetScreen } from "./grade-sheet-screen";

const firstStudent: GradeRow = {
  studentId: "11111111-1111-4111-8111-111111111111",
  nim: "042111001",
  name: "Sarah Amanda",
  grade: null,
  statusNilai: "belum_input",
};

const secondStudent: GradeRow = {
  studentId: "22222222-2222-4222-8222-222222222222",
  nim: "042111002",
  name: "Budi Santoso",
  grade: null,
  statusNilai: "belum_input",
};

function sheet(rows: GradeRow[] = [firstStudent, secondStudent]): GradeSheet {
  return { classId: classContextMock.id, rosterVersion: 1, rows };
}

afterEach(cleanup);

describe("GradeSheetScreen status nilai", () => {
  it("AC-UI-001.13 renders a Status nilai dropdown before the storage status column", () => {
    render(<GradeSheetScreen classItem={classContextMock} initialSheet={sheet()} />);

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);

    expect(headers).toContain("Status nilai");
    expect(headers.indexOf("Status nilai")).toBeLessThan(headers.indexOf("Status penyimpanan"));

    const firstStatus = screen.getByLabelText("Status nilai untuk Sarah Amanda");

    expect(firstStatus).toHaveValue("belum_input");
    expect(
      Array.from(firstStatus.querySelectorAll("option")).map((option) => option.textContent),
    ).toEqual(["Belum Input", "Sementara", "Final"]);
  });

  it("AC-UI-001.13 keeps two different statuses in the same table", async () => {
    const user = userEvent.setup();

    const save = vi.fn<GradeStatusSaveHandler>(async (input) =>
      success({ studentId: input.studentId, statusNilai: input.status }),
    );

    render(
      <GradeSheetScreen classItem={classContextMock} initialSheet={sheet()} onSaveStatus={save} />,
    );

    await user.selectOptions(screen.getByLabelText("Status nilai untuk Sarah Amanda"), "sementara");
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({ studentId: firstStudent.studentId, status: "sementara" }),
    );
    await user.selectOptions(screen.getByLabelText("Status nilai untuk Budi Santoso"), "final");
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({ studentId: secondStudent.studentId, status: "final" }),
    );

    expect(screen.getByLabelText("Status nilai untuk Sarah Amanda")).toHaveValue("sementara");
    expect(screen.getByLabelText("Status nilai untuk Budi Santoso")).toHaveValue("final");
    expect(screen.getByText("Status nilai Final tersimpan.")).toBeVisible();
  });

  it("AC-UI-001.13 leaves the grade editable and the storage status visible for Final", () => {
    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialSheet={sheet([{ ...firstStudent, statusNilai: "final" }])}
      />,
    );

    expect(screen.getByLabelText("Nilai angka untuk Sarah Amanda")).toBeEnabled();
    expect(screen.getByRole("columnheader", { name: "Status penyimpanan" })).toBeVisible();
    expect(screen.getByText("Kosong")).toBeVisible();
  });

  it("AC-UI-001.13 restores the previous status when the save is refused", async () => {
    const user = userEvent.setup();

    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialSheet={sheet([firstStudent])}
        onSaveStatus={async () => ({
          ok: false,
          error: { code: "INVALID_STUDENT", message: "Mahasiswa bukan peserta aktif kelas ini." },
        })}
      />,
    );

    await user.selectOptions(screen.getByLabelText("Status nilai untuk Sarah Amanda"), "final");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mahasiswa bukan peserta aktif kelas ini.",
    );
    expect(screen.getByLabelText("Status nilai untuk Sarah Amanda")).toHaveValue("belum_input");
  });
});
