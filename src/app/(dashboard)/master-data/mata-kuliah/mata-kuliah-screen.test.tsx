// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { failure, success } from "@/modules/shared";
import type { CourseDto, ProgramDto } from "@/modules/master-data";
import type { CourseChanges, CourseInput, UUID } from "@/modules/master-data";
import { MataKuliahScreen } from "./mata-kuliah-screen";
import type { MataKuliahScreenProps } from "./mata-kuliah-screen";

const timestamp = "2026-11-22T02:00:00Z";

const programs: ProgramDto[] = [
  {
    id: "68cc047d-0864-4207-a41b-1674139a1fac",
    code: "S2-MIKG",
    name: "Magister Ilmu Kedokteran Gigi",
    level: "S2",
    defaultCapacity: 30,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: "66dd047d-0864-4207-a41b-1674139a1fac",
    code: "S3-MIKG",
    name: "Doktor Ilmu Kedokteran Gigi",
    level: "S3",
    defaultCapacity: 20,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

const existingCourse: CourseDto = {
  id: "aa344fb4-90e4-45c8-b458-70366c8e9182",
  code: "MIKG601",
  name: "Metodologi Penelitian",
  programId: programs[0].id,
  createdAt: timestamp,
  updatedAt: timestamp,
};

function createCourseActions(
  initialCourses: CourseDto[],
  referencedCourseIds: UUID[],
): Pick<MataKuliahScreenProps, "createCourse" | "updateCourse" | "removeCourse"> {
  let courses = [...initialCourses];

  return {
    async createCourse(input: CourseInput) {
      if (courses.some((course) => course.code === input.code)) {
        return failure("CONFLICT", "Kode mata kuliah sudah digunakan.");
      }

      const timestamp = new Date().toISOString();

      const course: CourseDto = {
        id: crypto.randomUUID(),
        createdAt: timestamp,
        updatedAt: timestamp,
        ...input,
      };

      courses = [...courses, course];

      return success(course);
    },
    async updateCourse(id: UUID, changes: CourseChanges) {
      const current = courses.find((course) => course.id === id);

      if (!current) return failure("NOT_FOUND", "Mata kuliah tidak ditemukan.");

      if (courses.some((course) => course.id !== id && course.code === changes.code)) {
        return failure("CONFLICT", "Kode mata kuliah sudah digunakan.");
      }

      const course: CourseDto = {
        ...current,
        ...changes,
        updatedAt: new Date().toISOString(),
      };

      courses = courses.map((candidate) => (candidate.id === id ? course : candidate));

      return success(course);
    },
    async removeCourse(id: UUID) {
      if (referencedCourseIds.includes(id)) {
        return failure("MASTER_IN_USE", "Mata kuliah masih digunakan oleh kelas.");
      }

      courses = courses.filter((course) => course.id !== id);

      return success({ id });
    },
  };
}

function renderScreen(
  initialCourses: CourseDto[] = [existingCourse],
  props: Pick<MataKuliahScreenProps, "isLoading" | "loadError"> & {
    referencedCourseIds?: UUID[];
  } = {},
): void {
  const actions = createCourseActions(
    initialCourses,
    props.referencedCourseIds ?? [existingCourse.id],
  );

  render(
    <MataKuliahScreen
      initialCourses={initialCourses}
      programs={programs}
      {...actions}
      {...props}
    />,
  );
}

describe("Mata Kuliah screen", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.05 aligns the catalog header, toolbar, table, and dialog pattern", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByText("Data master")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Mata Kuliah" })).toBeVisible();
    expect(
      screen.getByText("Kelola kode unik mata kuliah dan program studi terkait."),
    ).toBeVisible();
    expect(
      screen.getByRole("searchbox", { name: "Cari kode atau nama mata kuliah" }),
    ).toBeVisible();
    expect(screen.getByLabelText("Filter Program Studi")).toBeVisible();
    expect(screen.getByRole("table", { name: "Daftar mata kuliah" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Program studi" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Tambah mata kuliah" }));

    expect(screen.getByRole("dialog", { name: "Tambah mata kuliah" })).toBeVisible();
    expect(screen.getByLabelText("Kode mata kuliah")).toBeVisible();
    expect(screen.getByRole("button", { name: "Simpan mata kuliah" })).toBeVisible();
  });

  it("AC-MD-003.01 creates a course with its study program and shows it in the list", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.type(screen.getByLabelText("Cari kode atau nama mata kuliah"), "MIKG601");
    await user.click(screen.getByRole("button", { name: "Tambah mata kuliah" }));
    expect(screen.queryByLabelText("SKS")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Kode mata kuliah"), "MIKG602");
    await user.type(screen.getByLabelText("Nama mata kuliah"), "Biostatistika");
    await user.selectOptions(screen.getByLabelText("Program Studi"), programs[0].id);
    await user.click(screen.getByRole("button", { name: "Simpan mata kuliah" }));

    expect(
      await screen.findByRole("row", { name: /MIKG602.*Biostatistika.*S2-MIKG/ }),
    ).toBeVisible();
  });

  it("AC-MD-003.01 clears a Program Studi filter that hides a newly created course", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.selectOptions(screen.getByLabelText("Filter Program Studi"), programs[0].id);
    await user.click(screen.getByRole("button", { name: "Tambah mata kuliah" }));
    await user.type(screen.getByLabelText("Kode mata kuliah"), "MIKG602");
    await user.type(screen.getByLabelText("Nama mata kuliah"), "Biostatistika");
    await user.selectOptions(screen.getByLabelText("Program Studi"), programs[1].id);
    await user.click(screen.getByRole("button", { name: "Simpan mata kuliah" }));

    expect(
      await screen.findByRole("row", { name: /MIKG602.*Biostatistika.*S3-MIKG/ }),
    ).toBeVisible();
  });

  it("AC-MD-003.02 explains duplicate codes and rejects a missing study program", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah mata kuliah" }));
    await user.type(screen.getByLabelText("Kode mata kuliah"), existingCourse.code);
    await user.type(screen.getByLabelText("Nama mata kuliah"), "Mata Kuliah Duplikat");
    await user.selectOptions(screen.getByLabelText("Program Studi"), programs[0].id);
    await user.click(screen.getByRole("button", { name: "Simpan mata kuliah" }));

    expect(await screen.findByText("Kode mata kuliah sudah digunakan.")).toBeVisible();
    expect(screen.getByText("Gunakan kode mata kuliah yang belum terdaftar.")).toBeVisible();
    expect(screen.getAllByRole("row", { name: /MIKG601/ })).toHaveLength(1);

    await user.clear(screen.getByLabelText("Kode mata kuliah"));
    await user.type(screen.getByLabelText("Kode mata kuliah"), "MIKG602");
    await user.selectOptions(screen.getByLabelText("Program Studi"), "");
    await user.click(screen.getByRole("button", { name: "Simpan mata kuliah" }));

    expect(await screen.findByText("Program studi wajib dipilih.")).toBeVisible();
    expect(screen.queryByRole("row", { name: /MIKG602/ })).not.toBeInTheDocument();
  });

  it("AC-MD-003.03 updates a course and shows the latest data in its details", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.type(
      screen.getByLabelText("Cari kode atau nama mata kuliah"),
      "Metodologi Penelitian",
    );
    const row = screen.getByRole("row", { name: /MIKG601.*Metodologi Penelitian/ });
    await user.click(within(row).getByRole("button", { name: "Ubah MIKG601" }));
    await user.clear(screen.getByLabelText("Nama mata kuliah"));
    await user.type(screen.getByLabelText("Nama mata kuliah"), "Metodologi Riset Klinis");
    await user.click(screen.getByRole("button", { name: "Simpan mata kuliah" }));

    const updatedRow = await screen.findByRole("row", { name: /MIKG601.*Metodologi Riset Klinis/ });
    await user.click(within(updatedRow).getByRole("button", { name: "Lihat MIKG601" }));

    expect(await screen.findByRole("dialog", { name: "Rincian mata kuliah" })).toHaveTextContent(
      "Metodologi Riset Klinis",
    );
    expect(screen.getByRole("dialog", { name: "Rincian mata kuliah" })).toHaveTextContent(
      "Magister Ilmu Kedokteran Gigi",
    );
  });

  it("AC-MD-003.04 confirms deletion and explains the class relation that blocks it", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Hapus MIKG601" }));
    expect(screen.getByRole("dialog", { name: "Konfirmasi penghapusan" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(await screen.findByText("Mata kuliah masih digunakan oleh kelas.")).toBeVisible();
    expect(
      screen.getByText("Perbaiki kelas terkait terlebih dahulu sebelum menghapus mata kuliah."),
    ).toBeVisible();
    expect(screen.getByRole("row", { name: /MIKG601/ })).toBeVisible();
  });

  it("shows loading, empty, and load-error states separately", () => {
    const actions = createCourseActions([], []);

    const { rerender } = render(
      <MataKuliahScreen initialCourses={[]} programs={programs} isLoading {...actions} />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar mata kuliah");
    expect(screen.queryByText("Belum ada mata kuliah.")).not.toBeInTheDocument();

    rerender(<MataKuliahScreen initialCourses={[]} programs={programs} {...actions} />);
    expect(screen.getByText("Belum ada mata kuliah.")).toBeVisible();

    rerender(
      <MataKuliahScreen
        initialCourses={[existingCourse]}
        programs={programs}
        loadError="Daftar mata kuliah belum dapat dimuat. Muat ulang halaman untuk mencoba lagi."
        {...actions}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Daftar mata kuliah belum dapat dimuat.");
    expect(screen.queryByRole("row", { name: /MIKG601/ })).not.toBeInTheDocument();
  });
});
