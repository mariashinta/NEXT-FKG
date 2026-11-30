// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import StudentError from "./error";
import Loading from "./loading";
import { MahasiswaScreen } from "./mahasiswa-screen";

const timestamp = "2026-11-22T02:00:00Z";

const program: ProgramDto = {
  id: "68cc047d-0864-4207-a41b-1674139a1fac",
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const existingStudent: StudentDto = {
  id: "aa344fb4-90e4-45c8-b458-70366c8e9182",
  nim: "20250001",
  name: "Rani Putri",
  cohortYear: 2025,
  programId: program.id,
  status: "aktif",
  email: null,
  phone: null,
  createdAt: timestamp,
  updatedAt: timestamp,
};

const anotherStudent: StudentDto = {
  ...existingStudent,
  id: "bb344fb4-90e4-45c8-b458-70366c8e9182",
  nim: "20250002",
  name: "Siti Aminah",
};

describe("Mahasiswa screen", () => {
  afterEach(() => cleanup());

  it("AC-MD-004.01 creates a student and makes it searchable", async () => {
    const user = userEvent.setup();
    render(<MahasiswaScreen initialStudents={[anotherStudent]} programs={[program]} />);

    await user.click(screen.getByRole("button", { name: "Tambah mahasiswa" }));
    await user.type(screen.getByLabelText("NIM"), "20260001");
    await user.type(screen.getByLabelText("Nama mahasiswa"), "Rani Putri");
    await user.clear(screen.getByLabelText("Angkatan"));
    await user.type(screen.getByLabelText("Angkatan"), "2026");
    await user.selectOptions(screen.getByLabelText("Program Studi"), program.id);
    await user.selectOptions(screen.getByLabelText("Status"), "aktif");
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    await user.type(
      screen.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" }),
      "Rani",
    );

    expect(
      screen.getByRole("row", { name: /20260001.*Rani Putri.*2026.*S2-MIKG.*Aktif/ }),
    ).toBeVisible();
    expect(screen.queryByRole("row", { name: /20250002/ })).not.toBeInTheDocument();
  });

  it("AC-MD-004.01 explains invalid student fields and keeps the form open", async () => {
    const user = userEvent.setup();
    render(<MahasiswaScreen initialStudents={[]} programs={[program]} />);

    await user.click(screen.getByRole("button", { name: "Tambah mahasiswa" }));
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(await screen.findByText("NIM minimal 8 karakter.")).toBeVisible();
    expect(screen.getByText("Nama minimal 2 karakter.")).toBeVisible();
    expect(screen.getByText("Program studi tidak sah.")).toBeVisible();
    expect(screen.getByRole("dialog", { name: "Tambah mahasiswa" })).toBeVisible();
    expect(screen.queryAllByRole("row")).toHaveLength(0);
  });

  it("AC-MD-004.02 rejects a duplicate NIM when adding a student", async () => {
    const user = userEvent.setup();
    render(<MahasiswaScreen initialStudents={[existingStudent]} programs={[program]} />);

    await user.click(screen.getByRole("button", { name: "Tambah mahasiswa" }));
    await user.type(screen.getByLabelText("NIM"), existingStudent.nim);
    await user.type(screen.getByLabelText("Nama mahasiswa"), "Mahasiswa Duplikat");
    await user.clear(screen.getByLabelText("Angkatan"));
    await user.type(screen.getByLabelText("Angkatan"), "2026");
    await user.selectOptions(screen.getByLabelText("Program Studi"), program.id);
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(await screen.findByText("NIM sudah digunakan mahasiswa lain.")).toBeVisible();
    expect(screen.getAllByRole("row", { name: /20250001/ })).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: "Tambah mahasiswa" })).toBeVisible();
  });

  it("AC-MD-004.02 rejects a duplicate NIM when editing a student", async () => {
    const user = userEvent.setup();
    render(
      <MahasiswaScreen initialStudents={[existingStudent, anotherStudent]} programs={[program]} />,
    );

    await user.click(screen.getByRole("button", { name: "Ubah 20250002" }));
    await user.clear(screen.getByLabelText("NIM"));
    await user.type(screen.getByLabelText("NIM"), existingStudent.nim);
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(await screen.findByText("NIM sudah digunakan mahasiswa lain.")).toBeVisible();
    expect(screen.getByRole("row", { name: /20250002.*Siti Aminah/ })).toBeVisible();
    expect(screen.getAllByRole("row", { name: /20250001/ })).toHaveLength(1);
  });

  it("AC-MD-004.03 shows only Ubah and Hapus actions and lets the administrator edit and delete", async () => {
    const user = userEvent.setup();
    render(<MahasiswaScreen initialStudents={[existingStudent]} programs={[program]} />);

    const originalRow = screen.getByRole("row", { name: /20250001/ });
    expect(
      within(originalRow)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Ubah", "Hapus"]);
    await user.click(within(originalRow).getByRole("button", { name: "Ubah 20250001" }));
    await user.clear(screen.getByLabelText("Nama mahasiswa"));
    await user.type(screen.getByLabelText("Nama mahasiswa"), "Rani Puspita");
    await user.selectOptions(screen.getByLabelText("Status"), "cuti");
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    const updatedRow = await screen.findByRole("row", { name: /20250001.*Rani Puspita.*Cuti/ });
    await user.click(within(updatedRow).getByRole("button", { name: "Hapus 20250001" }));
    expect(screen.getByRole("dialog", { name: "Konfirmasi penghapusan" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(screen.queryByRole("row", { name: /20250001/ })).not.toBeInTheDocument();
    expect(screen.getByText("Belum ada mahasiswa.")).toBeVisible();
  });

  it("AC-MD-004.04 refuses to delete a student in a class and preserves the history", async () => {
    const user = userEvent.setup();
    render(
      <MahasiswaScreen
        initialStudents={[existingStudent]}
        programs={[program]}
        referencedStudentIds={[existingStudent.id]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus 20250001" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(
      await screen.findByText("Mahasiswa sudah terdaftar pada kelas dan tidak dapat dihapus."),
    ).toBeVisible();
    expect(
      screen.getByText("Riwayat kelas tetap utuh. Hapus keikutsertaan kelas terlebih dahulu."),
    ).toBeVisible();
    expect(screen.getByRole("row", { name: /20250001.*Rani Putri/ })).toBeVisible();
    expect(screen.getByRole("button", { name: "Batal" })).toHaveFocus();
  });

  it("shows the route loading state", () => {
    render(<Loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar mahasiswa");
  });

  it("shows the empty student list", () => {
    render(<MahasiswaScreen initialStudents={[]} programs={[program]} />);
    expect(screen.getByText("Belum ada mahasiswa.")).toBeVisible();
  });

  it("shows the student route error state", async () => {
    const user = userEvent.setup();
    const retry = vi.fn<() => void>();
    render(<StudentError error={new Error("load failed")} retry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Daftar mahasiswa belum dapat dimuat.");

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
