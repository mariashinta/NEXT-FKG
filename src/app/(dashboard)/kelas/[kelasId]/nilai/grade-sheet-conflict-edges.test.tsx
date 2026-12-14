// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeRow, GradeSheet } from "@/modules/grades";
import { failure, success } from "@/modules/shared";
import { GradeSheetScreen } from "./grade-sheet-screen";
import type { GradeSheetScreenProps } from "./grade-sheet-types";

const firstStudentId = "11111111-1111-4111-8111-111111111111";
const secondStudentId = "22222222-2222-4222-8222-222222222222";

function makeSheet(rows: GradeRow[], rosterVersion = 2): GradeSheet {
  return {
    classId: classContextMock.id,
    rosterVersion,
    rows,
  };
}

afterEach(cleanup);

describe("GradeSheetScreen conflict edge cases", () => {
  it("AC-OP-003.05 AC-OP-003.07 keeps active letter drafts and reports drafted students removed from the roster on conflict", async () => {
    const user = userEvent.setup();

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () =>
      failure("GRADE_SHEET_CONFLICT", "Lembar nilai berubah. Muat ulang dan tinjau perubahan."),
    );

    const onReload = vi.fn<NonNullable<GradeSheetScreenProps["onReload"]>>(async () =>
      success(
        makeSheet(
          [
            {
              studentId: secondStudentId,
              nim: "042111002",
              name: "Budi Santoso",
              grade: null,
              statusNilai: "belum_input",
            },
          ],
          3,
        ),
      ),
    );

    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialSheet={makeSheet([
          {
            studentId: firstStudentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: null,
            statusNilai: "belum_input",
          },
          {
            studentId: secondStudentId,
            nim: "042111002",
            name: "Budi Santoso",
            grade: null,
            statusNilai: "belum_input",
          },
        ])}
        onReload={onReload}
        onSave={onSave}
      />,
    );

    await user.selectOptions(screen.getByLabelText("Jenis input nilai"), "huruf");
    await user.selectOptions(screen.getByLabelText("Nilai huruf untuk Sarah Amanda"), "A");
    await user.selectOptions(screen.getByLabelText("Nilai huruf untuk Budi Santoso"), "C+");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("Lembar nilai berubah. Muat ulang dan tinjau perubahan.");
    expect(alert).toHaveTextContent("Peserta tidak lagi aktif di roster: Sarah Amanda.");
    expect(screen.queryByRole("row", { name: /042111001.*Sarah Amanda/ })).toBeNull();

    const budiRow = screen.getByRole("row", { name: /042111002.*Budi Santoso/ });

    expect(within(budiRow).getByLabelText("Nilai huruf untuk Budi Santoso")).toHaveValue("C+");
    expect(
      within(budiRow).getByLabelText("Nilai angka kosong untuk Budi Santoso"),
    ).toHaveTextContent("—");
  });

  it("AC-OP-003.05 keeps existing drafts when reload fails after conflict", async () => {
    const user = userEvent.setup();

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () =>
      failure("GRADE_SHEET_CONFLICT", "Lembar nilai berubah. Muat ulang dan tinjau perubahan."),
    );

    const onReload = vi.fn<NonNullable<GradeSheetScreenProps["onReload"]>>(async () =>
      failure("DEPENDENCY_UNAVAILABLE", "Layanan nilai belum tersedia."),
    );

    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialSheet={makeSheet([
          {
            studentId: firstStudentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: null,
            statusNilai: "belum_input",
          },
        ])}
        onReload={onReload}
        onSave={onSave}
      />,
    );

    const sarahInput = screen.getByLabelText("Nilai angka untuk Sarah Amanda");

    await user.type(sarahInput, "77");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Lembar nilai berubah. Muat ulang dan tinjau perubahan.",
    );
    expect(sarahInput).toHaveValue("77");
  });
});
