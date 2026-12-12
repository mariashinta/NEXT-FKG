// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { classContextMock } from "@/modules/classes";
import { ClassDetailScreen } from "./class-detail-screen";
import { createActions, options } from "./classes-screen-test-fixtures";
import { ClassesScreen } from "./classes-screen";

describe("Kelas layout", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.08 aligns the class list with the mockup header, toolbar, and table", () => {
    const actions = createActions();

    render(
      <ClassesScreen
        actions={actions}
        filterSemesters={options.semesters}
        initialClasses={[classContextMock]}
        options={options}
      />,
    );

    expect(screen.getByRole("heading", { name: "Manajemen Kelas" })).toBeVisible();
    expect(screen.getByText("Akademik / kelas aktif")).toBeVisible();
    expect(
      screen.getByText(
        "Kelola kelas dengan nama otomatis dari jenjang, kode program studi, dan tahun angkatan.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Tambah kelas" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Ganjil 2026/2027 · kelas baru terhubung ke semester yang dipilih.",
    );
    expect(screen.getByRole("form", { name: "Penyaring kelas" })).toBeVisible();
    expect(screen.getByLabelText("Filter semester")).toBeVisible();
    expect(screen.getByLabelText("Filter Program Studi")).toBeVisible();

    const table = screen.getByRole("table", { name: "Daftar kelas" });

    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);

    expect(headers).toEqual([
      "Nama kelas & angkatan",
      "Mata kuliah",
      "Program studi",
      "PJMK",
      "Peserta",
      "Semester",
      "Aksi",
    ]);

    const row = screen.getByRole("row", { name: /S2 - MIKG - 2026/ });

    expect(within(row).getByRole("link", { name: "Rincian" })).toHaveAttribute(
      "href",
      `/kelas/${classContextMock.id}`,
    );
    expect(within(row).getByRole("button", { name: "Ubah" })).toBeVisible();
  });

  it("AC-UI-001.08 shows class information, quick actions, lecturers, and archive status", () => {
    const detailedClass = {
      ...classContextMock,
      activeStudentCount: 24,
      lecturers: [
        {
          assignmentId: "f5a93be6-57f8-4e42-9fc7-d3429f401d4d",
          lecturer: {
            id: "e10faf9b-4fc2-462b-bdd8-4e81dc86d215",
            nip: "198511102015041001",
            name: "drg. Maya Putri, Sp.KG",
            department: "Konservasi Gigi",
          },
        },
      ],
      pjmk: {
        assignmentId: "9d60b9f4-26d8-4d0c-a87e-88a6dcc26e2c",
        lecturer: {
          id: "246d8b67-43d6-49f0-98f2-7ecf5c26b0d3",
          nip: "198001012010121001",
          name: "drg. R. Aditya, Sp.KG",
          department: "Periodonsia",
        },
      },
    };

    render(
      <ClassDetailScreen
        archiveStatus={{ dhk: "sudah_unggah", dhun: "menunggu" }}
        classItem={detailedClass}
      />,
    );

    const information = screen.getByRole("region", { name: "Informasi akademik" });

    expect(within(information).getByText("Ganjil 2026/2027")).toBeVisible();
    expect(within(information).getByText("24 mahasiswa aktif")).toBeVisible();
    expect(within(information).getByText("Angkatan 2026")).toBeVisible();
    expect(within(information).getByText("MIKG601 — Metodologi Penelitian")).toBeVisible();

    const quickActions = screen.getByRole("region", { name: "Akses Cepat Kelas" });

    expect(within(quickActions).getByRole("link", { name: "Daftar Hadir Kuliah" })).toHaveAttribute(
      "href",
      `/kelas/${classContextMock.id}/dhk`,
    );
    expect(
      within(quickActions).getByRole("link", { name: "Daftar Hadir Ujian dan Nilai" }),
    ).toHaveAttribute("href", `/kelas/${classContextMock.id}/dhu`);
    expect(within(quickActions).getByRole("link", { name: "Input Nilai" })).toHaveAttribute(
      "href",
      `/kelas/${classContextMock.id}/nilai`,
    );
    expect(within(quickActions).getByRole("link", { name: "Riwayat Arsip Kelas" })).toHaveAttribute(
      "href",
      `/kelas/${classContextMock.id}/arsip`,
    );

    const lecturers = screen.getByRole("region", { name: "Penugasan dosen" });

    expect(within(lecturers).getByText("drg. R. Aditya, Sp.KG")).toBeVisible();
    expect(within(lecturers).getByText("drg. Maya Putri, Sp.KG")).toBeVisible();
    expect(within(lecturers).getByText("(Konservasi Gigi)")).toBeVisible();

    const archive = screen.getByRole("region", { name: "Status arsip" });

    expect(within(archive).getByText("Sudah Unggah")).toBeVisible();
    expect(within(archive).getByText("Menunggu")).toBeVisible();
  });

  it("AC-UI-001.08 keeps every class tab on the class ID with the active tab marked", () => {
    render(<ClassDetailScreen classItem={classContextMock} />);

    const tabs = screen.getByRole("navigation", { name: "Navigasi detail kelas" });
    const links = within(tabs).getAllByRole("link");

    expect(links).toHaveLength(7);

    for (const link of links) {
      expect(link.getAttribute("href")).toMatch(new RegExp(`^/kelas/${classContextMock.id}(/|$)`));
    }

    expect(within(tabs).getByRole("link", { name: "Info" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(tabs).toHaveClass("overflow-x-auto");
  });

  it("AC-UI-001.08 keeps class details visible and reports a failed edit-options read", () => {
    render(
      <ClassDetailScreen
        classItem={classContextMock}
        editOptionsError="Pilihan perubahan kelas belum dapat dimuat."
      />,
    );

    expect(screen.getByRole("region", { name: "Identitas kelas" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Pilihan perubahan kelas belum dapat dimuat.",
    );
    expect(screen.queryByRole("button", { name: "Ubah informasi" })).not.toBeInTheDocument();
  });
});
