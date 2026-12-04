// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { ClassContext } from "@/modules/classes";
import { ClassDetailScreen } from "./class-detail-screen";
import { ClassFixtureDetail } from "./class-fixture-detail";
import { ClassFixtureProvider } from "./class-fixture-provider";
import type { ClassCreationOptions } from "@/modules/master-data";
import { ClassesScreen, type ClassesScreenProps } from "./classes-screen";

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

type ClassesScreenHarnessProps = ClassesScreenProps & {
  initialClasses: ClassContext[];
};

function ClassesScreenHarness({
  initialClasses,
  ...props
}: ClassesScreenHarnessProps): React.JSX.Element {
  return (
    <ClassFixtureProvider initialClasses={initialClasses}>
      <ClassesScreen {...props} />
    </ClassFixtureProvider>
  );
}

function ClassesRouteHarness({
  initialClasses,
  options: creationOptions,
}: ClassesScreenHarnessProps): React.JSX.Element {
  const [classId, setClassId] = useState<string | null>(null);

  function navigateToClassDetail(event: React.MouseEvent<HTMLDivElement>): void {
    if (!(event.target instanceof Element)) return;

    const href = event.target.closest("a")?.getAttribute("href");
    const detailClassId = href?.match(/^\/kelas\/([\da-f-]{36})$/)?.[1];

    if (!detailClassId) return;

    event.preventDefault();
    setClassId(detailClassId);
  }

  return (
    <ClassFixtureProvider initialClasses={initialClasses}>
      <div onClickCapture={navigateToClassDetail}>
        {classId ? (
          <ClassFixtureDetail classId={classId} />
        ) : (
          <ClassesScreen options={creationOptions} />
        )}
      </div>
    </ClassFixtureProvider>
  );
}

describe("Kelas screen", () => {
  afterEach(() => cleanup());

  it("AC-KL-001.01 creates a class with its selected identity and generated name", async () => {
    const user = userEvent.setup();
    render(<ClassesScreenHarness initialClasses={[]} options={options} />);

    await user.click(screen.getByRole("button", { name: "Tambah kelas" }));
    await user.selectOptions(screen.getByLabelText("Program Studi"), programId);
    expect(screen.queryByRole("option", { name: /DIKG701/ })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Mata Kuliah"), courseId);
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2026");
    await user.selectOptions(screen.getByLabelText("Semester"), semesterId);

    expect(screen.getByLabelText("Nama Kelas")).toHaveValue("S2 - MIKG - 2026");

    await user.click(screen.getByRole("button", { name: "Simpan kelas" }));

    const row = await screen.findByRole("row", { name: /S2 - MIKG - 2026/ });
    expect(row).toHaveTextContent("MIKG601");
    expect(row).toHaveTextContent("Ganjil 2026/2027");
  });

  it("AC-KL-001.02 explains missing active semesters and rejects incomplete class data", async () => {
    const user = userEvent.setup();
    render(<ClassesScreenHarness initialClasses={[]} options={{ ...options, semesters: [] }} />);

    await user.click(screen.getByRole("button", { name: "Tambah kelas" }));
    expect(
      screen.getByText("Belum ada semester aktif. Aktifkan semester terlebih dahulu."),
    ).toBeVisible();

    await user.selectOptions(screen.getByLabelText("Program Studi"), programId);
    await user.selectOptions(screen.getByLabelText("Mata Kuliah"), courseId);
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2026");
    await user.click(screen.getByRole("button", { name: "Simpan kelas" }));

    expect(await screen.findByText("Pilih semester aktif.")).toBeVisible();
    expect(screen.getByText("Belum ada kelas.")).toBeVisible();
  });

  it("AC-KL-001.03 opens a created class detail with its saved identity", async () => {
    const user = userEvent.setup();
    render(<ClassesRouteHarness initialClasses={[]} options={options} />);

    await user.click(screen.getByRole("button", { name: "Tambah kelas" }));
    await user.selectOptions(screen.getByLabelText("Program Studi"), secondProgramId);
    await user.selectOptions(screen.getByLabelText("Mata Kuliah"), secondCourseId);
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2026");
    await user.selectOptions(screen.getByLabelText("Semester"), semesterId);
    await user.click(screen.getByRole("button", { name: "Simpan kelas" }));

    const row = await screen.findByRole("row", { name: /S3 - DIKG - 2026/ });
    const detailsLink = screen.getByRole("link", { name: "Lihat rincian" });

    expect(row).toHaveTextContent("DIKG701 — Filsafat Ilmu");
    expect(detailsLink.getAttribute("href")).toMatch(/^\/kelas\/[\da-f-]{36}$/);

    await user.click(detailsLink);

    const identity = screen.getByRole("region", { name: "Identitas kelas" });
    expect(screen.getByRole("heading", { name: "S3 - DIKG - 2026" })).toBeVisible();
    expect(within(identity).getByText("2026")).toBeVisible();
    expect(within(identity).getByText("S3-DIKG — Doktor Ilmu Kedokteran Gigi")).toBeVisible();
    expect(within(identity).getByText("DIKG701 — Filsafat Ilmu")).toBeVisible();
    expect(within(identity).getByText("Ganjil 2026/2027")).toBeVisible();
  });

  it("AC-KL-001.04 recalculates the saved name when its Program Studi or cohort year changes", async () => {
    const user = userEvent.setup();
    render(<ClassesScreenHarness initialClasses={[classContextMock]} options={options} />);

    const originalRow = screen.getByRole("row", { name: /S2 - MIKG - 2026/ });
    await user.click(within(originalRow).getByRole("button", { name: "Ubah informasi kelas" }));
    await user.selectOptions(screen.getByLabelText("Tahun Angkatan"), "2027");

    expect(screen.getByLabelText("Nama Kelas")).toHaveValue("S2 - MIKG - 2027");

    await user.click(screen.getByRole("button", { name: "Simpan perubahan" }));

    expect(await screen.findByRole("row", { name: /S2 - MIKG - 2027/ })).toBeVisible();
    expect(screen.queryByRole("row", { name: /S2 - MIKG - 2026/ })).not.toBeInTheDocument();

    const updatedRow = screen.getByRole("row", { name: /S2 - MIKG - 2027/ });
    await user.click(within(updatedRow).getByRole("button", { name: "Ubah informasi kelas" }));
    await user.selectOptions(screen.getByLabelText("Program Studi"), secondProgramId);
    expect(screen.queryByRole("option", { name: /MIKG601/ })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Mata Kuliah"), secondCourseId);

    expect(screen.getByLabelText("Nama Kelas")).toHaveValue("S3 - DIKG - 2027");

    await user.click(screen.getByRole("button", { name: "Simpan perubahan" }));

    const changedProgramRow = await screen.findByRole("row", { name: /S3 - DIKG - 2027/ });
    expect(changedProgramRow).toHaveTextContent("DIKG701 — Filsafat Ilmu");
  });

  it("displays the class identity on the detail screen", () => {
    render(<ClassDetailScreen classItem={classContextMock} />);

    expect(screen.getByRole("heading", { name: "S2 - MIKG - 2026" })).toBeVisible();
    expect(screen.getByText("S2-MIKG — Magister Ilmu Kedokteran Gigi")).toBeVisible();
    expect(screen.getByText("MIKG601 — Metodologi Penelitian")).toBeVisible();
  });

  it("shows loading, empty, and load-error states separately", () => {
    const { rerender } = render(
      <ClassesScreenHarness initialClasses={[]} options={options} isLoading />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar kelas");

    rerender(<ClassesScreenHarness initialClasses={[]} options={options} />);
    expect(screen.getByText("Belum ada kelas.")).toBeVisible();

    rerender(
      <ClassesScreenHarness
        initialClasses={[]}
        loadError="Daftar kelas belum dapat dimuat."
        options={options}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Daftar kelas belum dapat dimuat.");
    expect(screen.queryByText("Belum ada kelas.")).not.toBeInTheDocument();
  });
});
