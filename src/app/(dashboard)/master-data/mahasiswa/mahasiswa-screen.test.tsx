// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { failure, success } from "@/modules/shared";
import type { ProgramDto, StudentDto, StudentInput } from "@/modules/master-data";
import StudentError from "./error";
import Loading from "./loading";
import { MahasiswaScreen } from "./mahasiswa-screen";
import type { MahasiswaScreenProps } from "./mahasiswa-screen";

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

const createdStudent: StudentDto = {
  ...existingStudent,
  id: "cc344fb4-90e4-45c8-b458-70366c8e9182",
  nim: "20260001",
  name: "Rani Putri",
  cohortYear: 2026,
};

const defaultProps: MahasiswaScreenProps = {
  initialProgramId: "",
  initialSearch: "",
  initialStatus: "",
  initialStudents: [],
  limit: 25,
  page: 1,
  programs: [program],
  total: 0,
  onCreate: async () => success(createdStudent),
  onUpdate: async (id, changes) =>
    success({
      ...existingStudent,
      id,
      nim: changes.nim ?? existingStudent.nim,
      name: changes.name ?? existingStudent.name,
      cohortYear: changes.cohortYear ?? existingStudent.cohortYear,
      programId: changes.programId ?? existingStudent.programId,
      status: changes.status ?? existingStudent.status,
      email: changes.email === undefined ? existingStudent.email : changes.email,
      phone: changes.phone === undefined ? existingStudent.phone : changes.phone,
      updatedAt: timestamp,
    }),
  onRemove: async (id) => success({ id }),
};

function renderScreen(overrides: Partial<MahasiswaScreenProps> = {}): void {
  render(<MahasiswaScreen {...defaultProps} {...overrides} />);
}

async function enterStudent(
  user: ReturnType<typeof userEvent.setup>,
  input: StudentInput,
): Promise<void> {
  await user.type(screen.getByLabelText("NIM", { exact: true }), input.nim);
  await user.type(screen.getByLabelText("Nama mahasiswa", { exact: true }), input.name);
  await user.clear(screen.getByLabelText("Angkatan", { exact: true }));
  await user.type(screen.getByLabelText("Angkatan", { exact: true }), String(input.cohortYear));
  await user.selectOptions(
    screen.getByLabelText("Program Studi", { exact: true }),
    input.programId,
  );
  await user.selectOptions(
    screen.getByLabelText("Status", { exact: true }),
    input.status ?? "aktif",
  );
}

describe("Mahasiswa screen", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.06 renders the mockup filters and prefills them from the URL", () => {
    renderScreen({
      initialProgramId: program.id,
      initialSearch: "Rani",
      initialStatus: "cuti",
      initialStudents: [existingStudent],
      total: 1,
    });

    expect(screen.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" })).toHaveValue(
      "Rani",
    );
    expect(screen.getByRole("combobox", { name: "Filter program studi" })).toHaveValue(program.id);
    expect(screen.getByRole("combobox", { name: "Filter status" })).toHaveValue("cuti");
  });

  it("AC-UI-001.06 distinguishes an empty list from a filtered list", () => {
    renderScreen({ initialSearch: "Tidak ada", total: 0 });

    expect(screen.getByText("Mahasiswa tidak ditemukan.")).toBeVisible();
    expect(
      screen.getByText("Ubah kata kunci, program studi, atau status, lalu coba lagi."),
    ).toBeVisible();
  });

  it("AC-MD-005.01 links the student list to the import screen", () => {
    renderScreen();

    expect(screen.getByRole("link", { name: "Impor mahasiswa" })).toHaveAttribute(
      "href",
      "/master-data/mahasiswa/impor",
    );
  });

  it("renders a refreshed list after a successful create action", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn<MahasiswaScreenProps["onCreate"]>(async () => success(createdStudent));

    const { rerender } = render(
      <MahasiswaScreen
        {...defaultProps}
        initialStudents={[anotherStudent]}
        total={1}
        onCreate={onCreate}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Tambah mahasiswa" }));
    await enterStudent(user, {
      nim: createdStudent.nim,
      name: createdStudent.name,
      cohortYear: createdStudent.cohortYear,
      programId: createdStudent.programId,
      status: createdStudent.status,
    });
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(onCreate).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(
      <MahasiswaScreen
        {...defaultProps}
        initialStudents={[anotherStudent, createdStudent]}
        total={2}
        onCreate={onCreate}
      />,
    );

    expect(screen.getByRole("row", { name: /20260001.*Rani Putri/ })).toBeVisible();
    expect(screen.getByRole("row", { name: /20250002/ })).toBeVisible();
  }, 15_000);

  it("AC-MD-004.01 explains invalid student fields and keeps the form open", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah mahasiswa" }));
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(await screen.findByText("NIM minimal 8 karakter.")).toBeVisible();
    expect(screen.getByText("Nama minimal 2 karakter.")).toBeVisible();
    expect(screen.getByText("Program studi tidak sah.")).toBeVisible();
    expect(screen.getByRole("dialog", { name: "Tambah mahasiswa" })).toBeVisible();
    expect(screen.queryAllByRole("row")).toHaveLength(0);
  }, 15_000);

  it("AC-MD-004.02 shows the server uniqueness error when creating a duplicate NIM", async () => {
    const user = userEvent.setup();

    const onCreate = vi.fn<MahasiswaScreenProps["onCreate"]>(async () =>
      failure<StudentDto>("CONFLICT", "NIM harus unik. Gunakan NIM yang belum terdaftar."),
    );

    renderScreen({ initialStudents: [existingStudent], total: 1, onCreate });

    await user.click(screen.getByRole("button", { name: "Tambah mahasiswa" }));
    await enterStudent(user, {
      nim: existingStudent.nim,
      name: "Mahasiswa Duplikat",
      cohortYear: 2026,
      programId: program.id,
      status: "aktif",
    });
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(
      await screen.findByText("NIM harus unik. Gunakan NIM yang belum terdaftar."),
    ).toBeVisible();
    expect(screen.getAllByRole("row", { name: /20250001/ })).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: "Tambah mahasiswa" })).toBeVisible();
  }, 15_000);

  it("AC-MD-004.02 shows the server uniqueness error when updating to a duplicate NIM", async () => {
    const user = userEvent.setup();

    const onUpdate = vi.fn<MahasiswaScreenProps["onUpdate"]>(async () =>
      failure<StudentDto>("CONFLICT", "NIM harus unik. Gunakan NIM yang belum terdaftar."),
    );

    renderScreen({ initialStudents: [existingStudent, anotherStudent], total: 2, onUpdate });

    await user.click(screen.getByRole("button", { name: "Ubah 20250002" }));
    await user.clear(screen.getByLabelText("NIM", { exact: true }));
    await user.type(screen.getByLabelText("NIM", { exact: true }), existingStudent.nim);
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(
      await screen.findByText("NIM harus unik. Gunakan NIM yang belum terdaftar."),
    ).toBeVisible();
    expect(screen.getByRole("row", { name: /20250002.*Siti Aminah/ })).toBeVisible();
    expect(screen.getAllByRole("row", { name: /20250001/ })).toHaveLength(1);
    expect(onUpdate).toHaveBeenCalledOnce();
  }, 15_000);

  it("AC-MD-004.03 shows row actions and forwards successful edit and delete", async () => {
    const user = userEvent.setup();

    const onUpdate = vi.fn<MahasiswaScreenProps["onUpdate"]>(async (_id, changes) =>
      success({ ...existingStudent, ...changes, updatedAt: timestamp }),
    );

    const onRemove = vi.fn<MahasiswaScreenProps["onRemove"]>(async (id) => success({ id }));

    renderScreen({ initialStudents: [existingStudent], total: 1, onUpdate, onRemove });

    const originalRow = screen.getByRole("row", { name: /20250001/ });
    expect(
      within(originalRow)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Ubah", "Hapus"]);
    await user.click(within(originalRow).getByRole("button", { name: "Ubah 20250001" }));
    await user.clear(screen.getByLabelText("Nama mahasiswa", { exact: true }));
    await user.type(screen.getByLabelText("Nama mahasiswa", { exact: true }), "Rani Puspita");
    await user.selectOptions(screen.getByLabelText("Status", { exact: true }), "cuti");
    await user.click(screen.getByRole("button", { name: "Simpan mahasiswa" }));

    expect(onUpdate).toHaveBeenCalledOnce();
    expect(onUpdate).toHaveBeenCalledWith(
      existingStudent.id,
      expect.objectContaining({ name: "Rani Puspita", status: "cuti" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(within(originalRow).getByRole("button", { name: "Hapus 20250001" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(onRemove).toHaveBeenCalledWith(existingStudent.id);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  }, 15_000);

  it("AC-MD-004.04 keeps a historical student after the server refuses deletion", async () => {
    const user = userEvent.setup();

    const onRemove = vi.fn<MahasiswaScreenProps["onRemove"]>(async () =>
      failure<{ id: string }>(
        "MASTER_IN_USE",
        "Mahasiswa masih tercatat pada riwayat kelas dan tidak dapat dihapus.",
      ),
    );

    renderScreen({ initialStudents: [existingStudent], total: 1, onRemove });

    await user.click(screen.getByRole("button", { name: "Hapus 20250001" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(
      await screen.findByText(
        "Mahasiswa masih tercatat pada riwayat kelas dan tidak dapat dihapus.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText("Riwayat kelas tetap utuh. Hapus keikutsertaan kelas terlebih dahulu."),
    ).toBeVisible();
    expect(screen.getByRole("row", { name: /20250001.*Rani Putri/ })).toBeVisible();
    expect(onRemove).toHaveBeenCalledWith(existingStudent.id);
    expect(screen.getByRole("button", { name: "Batal" })).toHaveFocus();
  }, 15_000);

  it("shows the route loading state", () => {
    render(<Loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar mahasiswa");
  });

  it("shows the empty student list", () => {
    renderScreen();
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
