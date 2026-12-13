// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { GradeSheet } from "@/modules/grades";
import type { FilledGradeFormDocumentModel } from "@/modules/operational-documents";
import { DhkDocumentScreen } from "./dhk/dhk-document-screen";
import type { DhkDocumentModel } from "./dhk/use-dhk-document-state";
import { DhunDocumentScreen } from "./dhu/dhun-document-screen";
import { createDhunScreenTestModel } from "./dhu/dhun-screen-test-fixtures";
import { GradeSheetScreen } from "./nilai/grade-sheet-screen";

const classId = classContextMock.id;

function createDhkModel(): DhkDocumentModel {
  return {
    kind: "dhk",
    meetingCount: 16,
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: {
        assignmentId: "40000000-0000-4000-8000-000000000001",
        lecturer: {
          id: "40000000-0000-4000-8000-000000000002",
          nip: "19800001",
          name: "drg. R. Aditya, Sp.KG",
          department: "Konservasi",
        },
      },
      lecturers: [],
    },
    students: [
      { studentId: "50000000-0000-4000-8000-000000000001", nim: "042111001", name: "Sarah Amanda" },
    ],
  };
}

function createGradeSheet(): GradeSheet {
  return {
    classId,
    rosterVersion: 1,
    rows: [
      {
        studentId: "11111111-1111-4111-8111-111111111111",
        nim: "042111001",
        name: "Sarah Amanda",
        grade: { method: "angka", numericGrade: 88, letterGrade: "A", revision: 1 },
        statusNilai: "belum_input",
      },
    ],
  };
}

function createFilledGradeFormModel(): FilledGradeFormDocumentModel {
  return {
    kind: "filled-grade-form",
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: null,
      lecturers: [],
    },
    students: [
      {
        studentId: "11111111-1111-4111-8111-111111111111",
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: 88,
        letterGrade: "A",
      },
    ],
  };
}

afterEach(cleanup);

describe("Tab dokumen kelas", () => {
  it("AC-UI-001.10 aligns the DHK preview and export toolbar with the mockup", () => {
    render(<DhkDocumentScreen classId={classId} initialModel={createDhkModel()} />);

    expect(screen.getByText("Operasional / dokumen presensi")).toBeVisible();

    expect(screen.getByRole("heading", { name: "Daftar Hadir Kuliah" })).toBeVisible();
    expect(
      screen.getByText(
        "Format resmi Daftar Hadir Kuliah 16 pertemuan dengan ruang tanda tangan peserta dan dosen pengampu.",
      ),
    ).toBeVisible();

    const identity = screen.getByRole("region", { name: "Identitas kelas" });

    expect(identity).toHaveTextContent(classContextMock.name);
    expect(identity).toHaveTextContent("Aktif");

    const tabs = screen.getByRole("navigation", { name: "Navigasi detail kelas" });

    expect(within(tabs).getByRole("link", { name: "Daftar Hadir Kuliah" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(tabs).getByRole("link", { name: "Info" })).toHaveAttribute(
      "href",
      `/kelas/${classId}`,
    );

    const preview = screen.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" });

    expect(within(preview).getByText("Dokumen kelas")).toBeVisible();
    expect(within(preview).getByLabelText("Format ekspor")).toBeVisible();
    expect(within(preview).getByRole("button", { name: "Print" })).toBeVisible();
    expect(within(preview).getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();

    const table = within(preview).getByRole("table", {
      name: "Daftar Hadir Kuliah 16 pertemuan",
    });

    expect(within(table).getByRole("columnheader", { name: "Pertemuan 1 s/d 8" })).toHaveAttribute(
      "colspan",
      "8",
    );
    expect(within(table).getByRole("columnheader", { name: "Pertemuan 9 s/d 16" })).toHaveAttribute(
      "colspan",
      "8",
    );
    expect(within(table).getByRole("columnheader", { name: "Tanda Tangan" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Total Hadir" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Persentase (%)" })).toBeVisible();
  });

  it("AC-UI-001.10 aligns the DHUN exam and export toolbar with the mockup", () => {
    render(
      <DhunDocumentScreen
        classId={classId}
        initialExamType="uas"
        initialModel={createDhunScreenTestModel({ examType: "uas" })}
      />,
    );

    expect(screen.getByText("Operasional / dokumen ujian & nilai")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Daftar Hadir Ujian dan Nilai (DHUN)" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Format terpadu presensi kehadiran ujian mahasiswa sekaligus daftar perolehan nilai akhir.",
      ),
    ).toBeVisible();

    const tabs = screen.getByRole("navigation", { name: "Navigasi detail kelas" });

    expect(within(tabs).getByRole("link", { name: "Daftar Hadir Ujian & Nilai" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const preview = screen.getByRole("region", {
      name: "Pratinjau Daftar Hadir Ujian dan Nilai",
    });

    expect(within(preview).getByLabelText("Jenis ujian")).toHaveValue("uas");
    expect(within(preview).getByLabelText("Format ekspor")).toBeVisible();
    expect(within(preview).getByRole("button", { name: "Print" })).toBeVisible();
    expect(within(preview).getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();
  });

  it("AC-UI-001.10 aligns Input Nilai and keeps the filled grade form preview", () => {
    render(
      <GradeSheetScreen
        classItem={classContextMock}
        initialDocumentModel={createFilledGradeFormModel()}
        initialSheet={createGradeSheet()}
      />,
    );

    expect(screen.getByText("Manajemen Kelas / evaluasi")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Input Nilai" })).toBeVisible();
    expect(
      screen.getByText(
        "Pilih cara input nilai: angka 0–100 atau nilai huruf, lalu simpan perubahan.",
      ),
    ).toBeVisible();

    const tabs = screen.getByRole("navigation", { name: "Navigasi detail kelas" });

    expect(within(tabs).getByRole("link", { name: "Input Nilai" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const mode = screen.getByRole("region", { name: "Pemilihan metode penilaian" });

    expect(within(mode).getByLabelText("Jenis input nilai")).toHaveValue("angka");
    expect(within(mode).getByText(/Nilai huruf dihitung otomatis/)).toBeVisible();

    const table = screen.getByRole("table", { name: "Daftar Nilai Mahasiswa" });

    expect(within(table).getByRole("columnheader", { name: "Nilai Angka" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Konversi huruf" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Status nilai" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Status penyimpanan" })).toBeVisible();

    const preview = screen.getByRole("region", { name: "Pratinjau Formulir Nilai Terisi" });

    expect(within(preview).getByLabelText("Format ekspor")).toBeVisible();
    expect(within(preview).getByRole("button", { name: "Print" })).toBeVisible();
    expect(within(preview).getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();
    expect(
      within(preview).getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
    ).toBeVisible();
  });

  it("AC-UI-001.10 reports edit option failures without hiding the document preview", () => {
    const message = "Pilihan perubahan kelas belum dapat dimuat. Coba lagi.";

    const { unmount } = render(
      <DhkDocumentScreen
        classId={classId}
        editOptionsError={message}
        initialModel={createDhkModel()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" })).toBeVisible();

    unmount();

    const dhun = render(
      <DhunDocumentScreen
        classId={classId}
        editOptionsError={message}
        initialExamType="uas"
        initialModel={createDhunScreenTestModel({ examType: "uas" })}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(
      screen.getByRole("region", { name: "Pratinjau Daftar Hadir Ujian dan Nilai" }),
    ).toBeVisible();

    dhun.unmount();

    render(
      <GradeSheetScreen
        classItem={classContextMock}
        editOptionsError={message}
        initialDocumentModel={createFilledGradeFormModel()}
        initialSheet={createGradeSheet()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("region", { name: "Pratinjau Formulir Nilai Terisi" })).toBeVisible();
  });
});
