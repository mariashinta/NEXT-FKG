import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProgramDto, StudentDto, StudentInput } from "@/modules/master-data";
import { success } from "@/modules/shared";
import type { MahasiswaScreenProps } from "./mahasiswa-screen";
import { MahasiswaScreen } from "./mahasiswa-screen";

const timestamp = "2026-11-22T02:00:00Z";

export const program: ProgramDto = {
  id: "68cc047d-0864-4207-a41b-1674139a1fac",
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const existingStudent: StudentDto = {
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

export const anotherStudent: StudentDto = {
  ...existingStudent,
  id: "bb344fb4-90e4-45c8-b458-70366c8e9182",
  nim: "20250002",
  name: "Siti Aminah",
};

export const createdStudent: StudentDto = {
  ...existingStudent,
  id: "cc344fb4-90e4-45c8-b458-70366c8e9182",
  nim: "20260001",
  name: "Rani Putri",
  cohortYear: 2026,
};

export const defaultProps: MahasiswaScreenProps = {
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

export function renderScreen(overrides: Partial<MahasiswaScreenProps> = {}): void {
  render(<MahasiswaScreen {...defaultProps} {...overrides} />);
}

export async function enterStudent(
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
