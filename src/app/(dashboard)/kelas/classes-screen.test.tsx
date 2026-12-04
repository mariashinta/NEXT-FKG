// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { ClassRecord } from "@/modules/classes";
import type { ClassCreationOptions } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import type { ClassesScreenProps } from "./classes-screen";
import { ClassDetailScreen } from "./class-detail-screen";
import ClassesLoading from "./loading";
import { ClassesScreen } from "./classes-screen";

const timestamp = "2026-11-22T02:00:00Z";
const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const secondProgramId = "1a0a119f-12d4-4a17-9d8a-5c6600e3f4a0";
const semesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
const courseId = "aa344fb4-90e4-45c8-b458-70366c8e9182";
const secondCourseId = "de8e6797-3427-4d0c-9880-fbccf34d1178";

const options: ClassCreationOptions = {
  semesters: [
    {
      id: semesterId,
      startYear: 2026,
      endYear: 2027,
      term: "Ganjil",
      active: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ],
  programs: [
    {
      id: programId,
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
      defaultCapacity: 30,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: secondProgramId,
      code: "S3-DIKG",
      name: "Doktor Ilmu Kedokteran Gigi",
      level: "S3",
      defaultCapacity: 20,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ],
  courses: [
    {
      id: courseId,
      code: "MIKG601",
      name: "Metodologi Penelitian",
      programId,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    {
      id: secondCourseId,
      code: "DIKG701",
      name: "Filsafat Ilmu",
      programId: secondProgramId,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ],
};

const savedClass: ClassRecord = {
  id: "7bb4a5f1-5dc6-40ca-9d06-5966b2270861",
  semesterId,
  programId,
  courseId,
  cohortYear: 2026,
  name: "S2 - MIKG - 2026",
  rosterVersion: 0,
  createdAt: timestamp,
  updatedAt: timestamp,
};

function createActions(
  overrides: Partial<ClassesScreenProps["actions"]> = {},
): ClassesScreenProps["actions"] {
  return {
    loadOptions: vi.fn<ClassesScreenProps["actions"]["loadOptions"]>(
      async (selectedProgramId: string): Promise<Result<ClassCreationOptions>> => ({
        ok: true,
        data: {
          ...options,
          courses: options.courses.filter((course) => course.programId === selectedProgramId),
        },
      }),
    ),
    create: vi.fn<ClassesScreenProps["actions"]["create"]>(async (input) => ({
      ok: true,
      data: { ...savedClass, ...input },
    })),
    update: vi.fn<ClassesScreenProps["actions"]["update"]>(async (_id, changes) => ({
      ok: true,
      data: { ...savedClass, ...changes },
    })),
    ...overrides,
  };
}

describe("Kelas screen", () => {
  afterEach(() => cleanup());

  it("AC-KL-001.01 AC-MD-003.01 loads only the selected program course and creates its class", async () => {
    const user = userEvent.setup();
    const actions = createActions();
    render(
      <ClassesScreen actions={actions} initialClasses={[]} options={{ ...options, courses: [] }} />,
    );

    await user.click(screen.getByRole("button", { name: "Tambah kelas" }));
    await user.selectOptions(screen.getByLabelText("Program Studi"), programId);

    const courseOption = await screen.findByRole("option", {
      name: "MIKG601 — Metodologi Penelitian",
    });

    expect(courseOption).toBeVisible();
    expect(screen.queryByRole("option", { name: /DIKG701/ })).not.toBeInTheDocument();
    expect(actions.loadOptions).toHaveBeenCalledWith(programId);

    await user.selectOptions(screen.getByLabelText("Mata Kuliah"), courseId);
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2026");
    await user.selectOptions(screen.getByLabelText("Semester"), semesterId);
    expect(screen.getByLabelText("Nama Kelas")).toHaveValue("S2 - MIKG - 2026");
    await user.click(screen.getByRole("button", { name: "Simpan kelas" }));

    expect(actions.create).toHaveBeenCalledWith({
      semesterId,
      programId,
      courseId,
      cohortYear: 2026,
    });
    expect(screen.queryByRole("dialog", { name: "Tambah kelas" })).not.toBeInTheDocument();
  });

  it("AC-KL-001.02 explains the missing active semester and refuses incomplete data", async () => {
    const user = userEvent.setup();
    const actions = createActions();
    render(
      <ClassesScreen
        actions={actions}
        initialClasses={[]}
        options={{ ...options, semesters: [], courses: [] }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Tambah kelas" }));
    expect(
      screen.getByText("Belum ada semester aktif. Aktifkan semester terlebih dahulu."),
    ).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Program Studi"), programId);
    await screen.findByRole("option", { name: "MIKG601 — Metodologi Penelitian" });
    await user.selectOptions(screen.getByLabelText("Mata Kuliah"), courseId);
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2026");
    await user.click(screen.getByRole("button", { name: "Simpan kelas" }));

    expect(await screen.findByText("Pilih semester aktif.")).toBeVisible();
    expect(screen.getByText("Belum ada kelas.")).toBeVisible();
    expect(actions.create).not.toHaveBeenCalled();
  });

  it("AC-KL-001.03 displays the saved class identity on its detail screen", () => {
    render(<ClassDetailScreen classItem={classContextMock} />);

    expect(screen.getByRole("heading", { name: "S2 - MIKG - 2026" })).toBeVisible();
    const identity = screen.getByRole("region", { name: "Identitas kelas" });
    expect(within(identity).getByText("S2-MIKG — Magister Ilmu Kedokteran Gigi")).toBeVisible();
    expect(within(identity).getByText("MIKG601 — Metodologi Penelitian")).toBeVisible();
  });

  it("AC-KL-001.04 persists a cohort-year change for the same class", async () => {
    const user = userEvent.setup();
    const actions = createActions();
    render(
      <ClassesScreen
        actions={actions}
        initialClasses={[classContextMock]}
        options={{ ...options, courses: [] }}
      />,
    );

    const row = screen.getByRole("row", { name: /S2 - MIKG - 2026/ });
    await user.click(within(row).getByRole("button", { name: "Ubah informasi kelas" }));
    await screen.findByRole("option", { name: "MIKG601 — Metodologi Penelitian" });
    expect(screen.getByLabelText("Mata Kuliah")).toHaveValue(courseId);
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2027");
    expect(screen.getByLabelText("Nama Kelas")).toHaveValue("S2 - MIKG - 2027");
    await user.click(screen.getByRole("button", { name: "Simpan perubahan" }));

    expect(actions.update).toHaveBeenCalledWith(classContextMock.id, {
      programId,
      courseId,
      cohortYear: 2027,
    });
  });

  it("keeps the form draft and shows a saved API error when class creation fails", async () => {
    const user = userEvent.setup();

    const failedResult: Result<ClassRecord> = {
      ok: false,
      error: { code: "CONFLICT", message: "Kelas gagal disimpan." },
    };

    const actions = createActions({
      create: vi.fn<ClassesScreenProps["actions"]["create"]>(async () => failedResult),
    });

    render(
      <ClassesScreen actions={actions} initialClasses={[]} options={{ ...options, courses: [] }} />,
    );

    await user.click(screen.getByRole("button", { name: "Tambah kelas" }));
    await user.selectOptions(screen.getByLabelText("Program Studi"), programId);
    await user.selectOptions(screen.getByLabelText("Mata Kuliah"), courseId);
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2026");
    await user.selectOptions(screen.getByLabelText("Semester"), semesterId);
    await user.click(screen.getByRole("button", { name: "Simpan kelas" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Kelas gagal disimpan.");
    expect(screen.getByRole("dialog", { name: "Tambah kelas" })).toBeVisible();
    expect(screen.getByLabelText("Tahun Angkatan")).toHaveValue("2026");
  });

  it("announces loading while the class route is pending", () => {
    render(<ClassesLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar kelas");
  });

  it("distinguishes empty results from a list error", () => {
    const actions = createActions();

    const { rerender } = render(
      <ClassesScreen actions={actions} initialClasses={[]} options={options} />,
    );

    expect(screen.getByRole("region", { name: "Daftar kelas" })).toHaveTextContent(
      "Belum ada kelas.",
    );

    rerender(
      <ClassesScreen
        actions={actions}
        initialClasses={[]}
        loadError="Daftar kelas belum dapat dimuat."
        options={options}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Daftar kelas belum dapat dimuat.");
    expect(screen.queryByText("Belum ada kelas.")).not.toBeInTheDocument();
  });

  it("reports a failed program course lookup and lets the administrator retry", async () => {
    const user = userEvent.setup();

    const failedResult: Result<ClassCreationOptions> = {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Mata Kuliah belum dapat dimuat." },
    };

    const loadOptions = vi.fn<ClassesScreenProps["actions"]["loadOptions"]>(
      async () => failedResult,
    );

    const actions = createActions({ loadOptions });
    render(
      <ClassesScreen actions={actions} initialClasses={[]} options={{ ...options, courses: [] }} />,
    );

    await user.click(screen.getByRole("button", { name: "Tambah kelas" }));
    await user.selectOptions(screen.getByLabelText("Program Studi"), programId);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(failedResult.error.message),
    );
    expect(
      screen.queryByText("Belum ada Mata Kuliah untuk Program Studi ini."),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(2));
  });
});
