// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeRow, GradeSheet } from "@/modules/grades";
import type {
  FilledGradeFormDocumentModel,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import { success, type Result } from "@/modules/shared";
import { GradeSheetScreen } from "./grade-sheet-screen";
import type { GradeSheetScreenProps } from "./grade-sheet-types";

const classId = classContextMock.id;
const firstStudentId = "11111111-1111-4111-8111-111111111111";
const secondStudentId = "22222222-2222-4222-8222-222222222222";

function makeSheet(rows: GradeRow[], rosterVersion = 2): GradeSheet {
  return { classId, rosterVersion, rows };
}

function makeFilledFormModel(
  students: FilledGradeFormDocumentModel["students"],
): FilledGradeFormDocumentModel {
  return {
    kind: "filled-grade-form",
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: classContextMock.pjmk,
      lecturers: classContextMock.lecturers,
    },
    students,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("GradeSheetScreen Formulir Nilai Terisi", () => {
  it("AC-OP-004.01 AC-OP-003.07 renders filled form preview in Input Nilai tab without extra menus or paper controls, keeps unsaved drafts out, and downloads selected format", async () => {
    const user = userEvent.setup();

    const fetchStub = vi.fn<typeof fetch>(
      async () =>
        new Response(new Uint8Array([80, 75, 3, 4]), {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": 'attachment; filename="NILAI_S2-MIKG.xlsx"',
          },
        }),
    );

    vi.stubGlobal("fetch", fetchStub);

    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn<(object: Blob | MediaSource) => string>(
      () => "blob:http://localhost/test-nilai",
    );
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    try {
      render(
        <GradeSheetScreen
          classItem={classContextMock}
          initialDocumentError={null}
          initialDocumentModel={makeFilledFormModel([
            {
              studentId: firstStudentId,
              nim: "042111001",
              name: "Sarah Amanda",
              numericGrade: 0,
              letterGrade: "E",
            },
            {
              studentId: secondStudentId,
              nim: "042111002",
              name: "Budi Santoso",
              numericGrade: null,
              letterGrade: "B+",
            },
          ])}
          initialSheet={makeSheet([
            {
              studentId: firstStudentId,
              nim: "042111001",
              name: "Sarah Amanda",
              grade: { method: "angka", numericGrade: 0, letterGrade: "E", revision: 1 },
              statusNilai: "belum_input",
            },
            {
              studentId: secondStudentId,
              nim: "042111002",
              name: "Budi Santoso",
              grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 1 },
              statusNilai: "belum_input",
            },
          ])}
        />,
      );

      const tabs = screen.getByRole("navigation", { name: "Navigasi detail kelas" });
      expect(within(tabs).queryByRole("link", { name: /Formulir Nilai/i })).toBeNull();
      expect(screen.queryByLabelText(/Ukuran Kertas/i)).toBeNull();
      expect(screen.queryByText(/Formulir Kosong/i)).toBeNull();
      expect(screen.queryByText(/Dokumen Gabungan/i)).toBeNull();

      const previewSection = screen.getByRole("region", {
        name: "Pratinjau Formulir Nilai Terisi",
      });

      expect(within(previewSection).getByLabelText("Format ekspor")).toBeVisible();
      expect(within(previewSection).getByRole("button", { name: "Print" })).toBeVisible();
      expect(within(previewSection).getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();

      const article = within(previewSection).getByRole("article", {
        name: "Isi dokumen Formulir Nilai Terisi",
      });

      const sarahInput = screen.getByLabelText("Nilai angka untuk Sarah Amanda");
      await user.clear(sarahInput);
      await user.type(sarahInput, "95");

      const sarahPreviewRow = within(article).getByRole("row", {
        name: /042111001.*Sarah Amanda/,
      });

      expect(
        within(sarahPreviewRow)
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ).toEqual(["1", "042111001", "Sarah Amanda", "0", "E", ""]);

      const budiPreviewRow = within(article).getByRole("row", {
        name: /042111002.*Budi Santoso/,
      });

      expect(
        within(budiPreviewRow)
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ).toEqual(["2", "042111002", "Budi Santoso", "—", "B+", ""]);

      await user.selectOptions(within(previewSection).getByLabelText("Format ekspor"), "xlsx");
      await user.click(within(previewSection).getByRole("button", { name: "Unduh Dokumen" }));

      expect(fetchStub).toHaveBeenCalledWith(
        `/api/classes/${classId}/documents/filled-grade-form?format=xlsx`,
        expect.objectContaining({ cache: "no-store" }),
      );
    } finally {
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });

  it("AC-OP-004.02 AC-OP-003.07 refreshes preview from NO_SAVED_GRADES after save and refreshes before Print", async () => {
    const user = userEvent.setup();
    const printedSnapshots: string[] = [];

    vi.stubGlobal("print", () => {
      const article = screen.getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" });
      printedSnapshots.push(article.textContent ?? "");
    });

    const onSave = vi.fn<NonNullable<GradeSheetScreenProps["onSave"]>>(async () =>
      success({ savedCount: 1 }),
    );

    const onReload = vi.fn<NonNullable<GradeSheetScreenProps["onReload"]>>(async () =>
      success(
        makeSheet(
          [
            {
              studentId: firstStudentId,
              nim: "042111001",
              name: "Sarah Amanda",
              grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 1 },
              statusNilai: "belum_input",
            },
            {
              studentId: secondStudentId,
              nim: "042111002",
              name: "Budi Santoso",
              grade: null,
              statusNilai: "belum_input",
            },
          ],
          2,
        ),
      ),
    );

    const savedModel = makeFilledFormModel([
      {
        studentId: firstStudentId,
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: null,
        letterGrade: "B+",
      },
      {
        studentId: secondStudentId,
        nim: "042111002",
        name: "Budi Santoso",
        numericGrade: null,
        letterGrade: null,
      },
    ]);

    const printRefreshedModel = makeFilledFormModel([
      {
        studentId: firstStudentId,
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: 91,
        letterGrade: "A",
      },
      {
        studentId: secondStudentId,
        nim: "042111002",
        name: "Budi Santoso",
        numericGrade: 0,
        letterGrade: "E",
      },
    ]);

    const onDocumentRefresh = vi
      .fn<() => Promise<Result<OperationalDocumentModel>>>()
      .mockResolvedValueOnce(success(savedModel))
      .mockResolvedValueOnce(success(printRefreshedModel));

    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialDocumentError={{
          code: "NO_SAVED_GRADES",
          message: "Belum ada nilai tersimpan untuk peserta aktif.",
        }}
        initialDocumentModel={null}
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
        onDocumentRefresh={onDocumentRefresh}
        onReload={onReload}
        onSave={onSave}
      />,
    );

    const previewSection = screen.getByRole("region", {
      name: "Pratinjau Formulir Nilai Terisi",
    });

    expect(within(previewSection).getByRole("status")).toHaveTextContent(
      "Belum ada nilai tersimpan untuk peserta aktif.",
    );
    expect(within(previewSection).getByRole("button", { name: "Print" })).toBeDisabled();
    expect(within(previewSection).getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText("Jenis input nilai"), "huruf");
    await user.selectOptions(screen.getByLabelText("Nilai huruf untuk Sarah Amanda"), "B+");
    await user.click(screen.getByRole("button", { name: "Simpan nilai" }));

    const article = await within(previewSection).findByRole("article", {
      name: "Isi dokumen Formulir Nilai Terisi",
    });

    expect(onDocumentRefresh).toHaveBeenCalledTimes(1);
    expect(within(previewSection).getByRole("button", { name: "Print" })).toBeEnabled();
    expect(within(previewSection).getByRole("button", { name: "Unduh Dokumen" })).toBeEnabled();

    const sarahPreviewRow = within(article).getByRole("row", { name: /042111001.*Sarah Amanda/ });
    expect(
      within(sarahPreviewRow)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["1", "042111001", "Sarah Amanda", "—", "B+", ""]);

    await user.click(within(previewSection).getByRole("button", { name: "Print" }));

    expect(onDocumentRefresh).toHaveBeenCalledTimes(2);
    expect(printedSnapshots).toHaveLength(1);
    expect(printedSnapshots[0]).toContain("91");
    expect(printedSnapshots[0]).toContain("0");
  });
});
