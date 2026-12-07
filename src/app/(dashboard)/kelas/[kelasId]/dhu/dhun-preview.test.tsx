// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { DhunDocumentModel } from "@/modules/operational-documents";
import { DhunPreview } from "./dhun-preview";

function createDhunModel(overrides?: Partial<DhunDocumentModel>): DhunDocumentModel {
  return {
    kind: "dhun",
    examType: "uas",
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
          nip: "197808122003121002",
          name: "drg. R. Aditya, Sp.KG",
          department: "Konservasi",
        },
      },
      lecturers: [
        {
          assignmentId: "40000000-0000-4000-8000-000000000003",
          lecturer: {
            id: "40000000-0000-4000-8000-000000000004",
            nip: "197905122006042003",
            name: "drg. Maya Putri, Sp.KG",
            department: "Konservasi",
          },
        },
        {
          assignmentId: "40000000-0000-4000-8000-000000000005",
          lecturer: {
            id: "40000000-0000-4000-8000-000000000006",
            nip: "198103152008121001",
            name: "drg. Hendra Wijaya, Sp.BM",
            department: "Bedah Mulut",
          },
        },
      ],
    },
    students: [
      {
        studentId: "50000000-0000-4000-8000-000000000001",
        nim: "202610001",
        name: "Adinda Putri Lestari",
        numericGrade: 0,
        letterGrade: "E",
      },
      {
        studentId: "50000000-0000-4000-8000-000000000002",
        nim: "202610005",
        name: "Farhan Dwi Prasetyo",
        numericGrade: null,
        letterGrade: "B+",
      },
      {
        studentId: "50000000-0000-4000-8000-000000000003",
        nim: "202610009",
        name: "Intan Maharani",
        numericGrade: null,
        letterGrade: null,
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
});

describe("DhunPreview", () => {
  it("AC-OP-002.01 AC-OP-002.02 renders DHUN identity, exam type, attendance columns, grades including zero and dash, exam minutes, and PJMK/Pengampu signatures", () => {
    render(<DhunPreview model={createDhunModel({ examType: "uts" })} />);

    const article = screen.getByRole("article", { name: "Isi dokumen DHUN" });

    expect(article).toHaveTextContent("DAFTAR HADIR UJIAN DAN NILAI (DHUN)");
    expect(article).toHaveTextContent("Ujian Tengah Semester (UTS)");
    expect(article).toHaveTextContent(classContextMock.name);
    expect(article).toHaveTextContent(
      `${classContextMock.course.code} - ${classContextMock.course.name}`,
    );
    expect(article).toHaveTextContent(
      `${classContextMock.semester.term} ${classContextMock.semester.startYear}/${classContextMock.semester.endYear}`,
    );

    const table = within(article).getByRole("table", {
      name: "Daftar Hadir Ujian dan Nilai mahasiswa",
    });

    for (const column of [
      /^No$/,
      /^NIM$/,
      /^Nama Mahasiswa$/,
      /^Tanda Tangan Mahasiswa \(Ujian\)$/,
      /^Nilai Angka$/,
      /^Nilai Huruf$/,
      /^Catatan \/ Keterangan$/,
    ]) {
      expect(within(table).getByRole("columnheader", { name: column })).toBeVisible();
    }

    const zeroRow = within(table).getByRole("row", { name: /202610001.*Adinda Putri Lestari/ });
    expect(
      within(zeroRow)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["1", "202610001", "Adinda Putri Lestari", "", "0", "E", ""]);

    const directLetterRow = within(table).getByRole("row", {
      name: /202610005.*Farhan Dwi Prasetyo/,
    });

    expect(
      within(directLetterRow)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["2", "202610005", "Farhan Dwi Prasetyo", "", "—", "B+", ""]);

    const ungradedRow = within(table).getByRole("row", { name: /202610009.*Intan Maharani/ });
    expect(
      within(ungradedRow)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["3", "202610009", "Intan Maharani", "", "—", "—", ""]);

    const minutes = within(article).getByRole("region", { name: "Berita Acara Ujian" });
    expect(minutes).toHaveTextContent("Tanggal Ujian:");
    expect(minutes).toHaveTextContent("Ruang Ujian:");
    expect(minutes).toHaveTextContent("Jumlah Peserta Terdaftar: 3");
    expect(minutes).toHaveTextContent("Jumlah Hadir:");
    expect(minutes).toHaveTextContent("Jumlah Tidak Hadir:");

    const signatures = within(article).getByRole("region", {
      name: "Tanda tangan Dosen PJMK dan Pengampu",
    });

    expect(signatures).toHaveTextContent("Dosen Pengampu / Penguji,");
    expect(signatures).toHaveTextContent("( drg. Maya Putri, Sp.KG )");
    expect(signatures).toHaveTextContent("NIP: 197905122006042003");
    expect(signatures).toHaveTextContent("( drg. Hendra Wijaya, Sp.BM )");
    expect(signatures).toHaveTextContent("NIP: 198103152008121001");
    expect(signatures).toHaveTextContent("Dosen PJMK,");
    expect(signatures).toHaveTextContent("( drg. R. Aditya, Sp.KG )");
    expect(signatures).toHaveTextContent("NIP: 197808122003121002");
  });

  it("AC-OP-002.02 shows unassigned labels and manual signature lines when PJMK and Pengampu are absent", () => {
    const base = createDhunModel({ examType: "uas" });

    render(
      <DhunPreview
        model={{
          ...base,
          context: { ...base.context, pjmk: null, lecturers: [] },
        }}
      />,
    );

    const article = screen.getByRole("article", { name: "Isi dokumen DHUN" });

    expect(article).toHaveTextContent("Ujian Akhir Semester (UAS)");
    expect(article).toHaveTextContent("Belum ditetapkan");

    const signatures = within(article).getByRole("region", {
      name: "Tanda tangan Dosen PJMK dan Pengampu",
    });

    expect(signatures).toHaveTextContent("Dosen Pengampu / Penguji,");
    expect(signatures).toHaveTextContent("Dosen PJMK,");
    expect(signatures).toHaveTextContent("( .................................................. )");
    expect(signatures).toHaveTextContent("NIP: ...............................................");
  });
});
