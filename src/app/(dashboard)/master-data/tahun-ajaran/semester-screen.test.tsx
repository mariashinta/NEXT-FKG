// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { SemesterDto } from "@/modules/master-data";
import type { SemesterScreenActions } from "./semester-screen";
import { classSemesterIds, semesterFixtures } from "./semester-fixtures";
import { SemesterScreen } from "./semester-screen";

const timestamp = "2026-11-22T02:00:00Z";

function semester(
  index: number,
  values: Partial<Pick<SemesterDto, "startYear" | "term" | "active">> = {},
): SemesterDto {
  return {
    id: `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    startYear: values.startYear ?? 2025,
    endYear: (values.startYear ?? 2025) + 1,
    term: values.term ?? "Ganjil",
    active: values.active ?? false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function renderScreen(initialSemesters: SemesterDto[] = semesterFixtures, initialError?: string) {
  const actions: SemesterScreenActions = {
    async create(input) {
      const duplicate = initialSemesters.some(
        (existing) => existing.startYear === input.startYear && existing.term === input.term,
      );

      if (duplicate) {
        return {
          ok: false,
          error: {
            code: "CONFLICT",
            message: "Kombinasi tahun ajaran dan jenis semester sudah digunakan.",
          },
        };
      }

      return {
        ok: true,
        data: semester(5, {
          startYear: input.startYear,
          term: input.term,
          active: input.active,
        }),
      };
    },
    async update(id, changes) {
      const existing = initialSemesters.find((item) => item.id === id);

      if (!existing) {
        return { ok: false, error: { code: "NOT_FOUND", message: "Semester tidak ditemukan." } };
      }

      return { ok: true, data: { ...existing, ...changes, updatedAt: timestamp } };
    },
    async remove(id) {
      if (classSemesterIds.includes(id)) {
        return {
          ok: false,
          error: {
            code: "MASTER_IN_USE",
            message: "Semester masih memiliki kelas dan tidak dapat dihapus.",
          },
        };
      }

      return { ok: true, data: { id } };
    },
    async setActive(id, active) {
      const existing = initialSemesters.find((item) => item.id === id);

      if (!existing) {
        return { ok: false, error: { code: "NOT_FOUND", message: "Semester tidak ditemukan." } };
      }

      return { ok: true, data: { ...existing, active, updatedAt: timestamp } };
    },
  };

  const rendered = render(
    <SemesterScreen
      actions={actions}
      initialError={initialError}
      initialPage={{ page: 1, limit: 25, total: initialSemesters.length }}
      initialSemesters={initialSemesters}
    />,
  );

  return { ...rendered, actions };
}

describe("Semester screen", () => {
  afterEach(cleanup);

  it("AC-MD-002.01 creates a semester with its selected initial status", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah semester" }));
    await user.clear(screen.getByLabelText("Tahun mulai"));
    await user.type(screen.getByLabelText("Tahun mulai"), "2028");
    await user.selectOptions(screen.getByLabelText("Tipe semester"), "Genap");
    await user.selectOptions(screen.getByLabelText("Status awal"), "true");
    await user.click(screen.getByRole("button", { name: "Simpan semester" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Semester Genap 2028/2029 berhasil disimpan.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("AC-MD-002.02 activates an inactive semester", async () => {
    const user = userEvent.setup();
    const { actions, rerender } = renderScreen([semester(1, { startYear: 2024, term: "Genap" })]);

    await user.click(screen.getByRole("button", { name: "Aktifkan Semester Genap 2024/2025" }));

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 1 }}
        initialSemesters={[semester(1, { startYear: 2024, term: "Genap", active: true })]}
      />,
    );

    const row = screen.getByRole("row", { name: /2024\/2025.*Genap/ });
    expect(row).toBeVisible();
    expect(within(row).getByText("Aktif", { exact: true })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Semester Genap 2024/2025 berhasil diaktifkan.",
    );
  });

  it("AC-MD-002.03 keeps the previous active semester when another is activated", async () => {
    const user = userEvent.setup();
    const active = semester(1, { startYear: 2024, term: "Ganjil", active: true });
    const inactive = semester(2, { startYear: 2025, term: "Genap" });
    const { actions, rerender } = renderScreen([active, inactive]);

    await user.click(screen.getByRole("button", { name: "Aktifkan Semester Genap 2025/2026" }));

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 2 }}
        initialSemesters={[active, { ...inactive, active: true }]}
      />,
    );

    const activeRows = screen.getAllByRole("row").slice(1);
    expect(activeRows).toHaveLength(2);
    expect(activeRows.every((row) => within(row).getByText("Aktif", { exact: true }))).toBe(true);
    expect(screen.getByText("2 semester aktif")).toBeVisible();
  });

  it("AC-MD-002.04 rejects a referenced semester and deletes an unreferenced semester", async () => {
    const user = userEvent.setup();

    const { actions, rerender } = renderScreen([
      semesterFixtures[0],
      semester(4, { startYear: 2025, term: "Genap" }),
    ]);

    await user.click(screen.getByRole("button", { name: "Hapus Semester Ganjil 2026/2027" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(
      await screen.findByText("Semester masih memiliki kelas dan tidak dapat dihapus."),
    ).toBeVisible();
    const row = screen.getByRole("row", { name: /2026\/2027.*Ganjil/ });
    expect(row).toBeVisible();
    expect(within(row).getByText("Aktif", { exact: true })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Tutup dialog" }));
    await user.click(screen.getByRole("button", { name: "Hapus Semester Genap 2025/2026" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 1 }}
        initialSemesters={[semesterFixtures[0]]}
      />,
    );

    expect(screen.queryByRole("row", { name: /2025\/2026.*Genap/ })).not.toBeInTheDocument();
  });

  it("restores focus to Tambah semester after keyboard deletion", async () => {
    const user = userEvent.setup();
    const target = semester(4, { startYear: 2025, term: "Genap" });
    const { actions, rerender } = renderScreen([target]);

    let resolveDelete:
      | ((result: Awaited<ReturnType<SemesterScreenActions["remove"]>>) => void)
      | undefined;

    actions.remove = () =>
      new Promise((resolve) => {
        resolveDelete = resolve;
      });

    await user.tab();
    await user.tab();
    await user.tab();
    const deleteButton = screen.getByRole("button", { name: "Hapus Semester Genap 2025/2026" });
    await user.tab();
    expect(deleteButton).toHaveFocus();

    await user.keyboard("{Enter}");
    await user.tab();
    await user.tab();
    const confirmButton = screen.getByRole("button", { name: "Konfirmasi hapus" });
    expect(confirmButton).toHaveFocus();
    await user.keyboard("{Enter}");

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 0 }}
        initialSemesters={[]}
      />,
    );

    if (!resolveDelete) throw new Error("The delete action did not start.");

    resolveDelete({ ok: true, data: { id: target.id } });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Tambah semester" })).toHaveFocus();
    });
  });

  it("AC-MD-002.01 keeps a duplicate semester draft and explains the conflict", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah semester" }));
    await user.click(screen.getByRole("button", { name: "Simpan semester" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kombinasi tahun ajaran dan jenis semester sudah digunakan.",
    );
    expect(screen.getByLabelText("Tahun mulai")).toHaveValue(2026);
    expect(screen.getByLabelText("Tipe semester")).toHaveValue("Ganjil");
    expect(screen.getAllByRole("row", { name: /2026\/2027.*Ganjil/ })).toHaveLength(1);
  });

  it("AC-MD-002.01 explains an empty start year in Indonesian", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah semester" }));
    await user.clear(screen.getByLabelText("Tahun mulai"));
    await user.click(screen.getByRole("button", { name: "Simpan semester" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tahun ajaran harus diisi dengan angka.",
    );
  });

  it("shows both active semesters in the page fixture", () => {
    renderScreen();

    expect(screen.getByText("2 semester aktif")).toBeVisible();
    expect(screen.getAllByText("Aktif")).toHaveLength(2);
  });

  it("shows an empty list when no semesters exist", () => {
    renderScreen([]);

    expect(screen.getByText("Belum ada semester.")).toBeVisible();
  });

  it("AC-MD-002.01 links through the server-reported semester pages", () => {
    const { actions, rerender } = renderScreen();

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 4, limit: 25, total: 101 }}
        initialSemesters={semesterFixtures}
      />,
    );

    const pagination = screen.getByRole("navigation", { name: "Paginasi semester" });

    expect(within(pagination).getByRole("link", { name: "Halaman sebelumnya" })).toHaveAttribute(
      "href",
      "?page=3",
    );
    expect(within(pagination).getByRole("link", { name: "Halaman berikutnya" })).toHaveAttribute(
      "href",
      "?page=5",
    );
    expect(pagination).toHaveTextContent("Halaman 4 dari 5");
  });

  it("renders fresh server rows after revalidation without a full reload", () => {
    const { actions, rerender } = renderScreen([]);
    const refreshedSemester = semester(6, { startYear: 2031, term: "Genap" });

    expect(screen.getByText("Belum ada semester.")).toBeVisible();

    rerender(
      <SemesterScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 1 }}
        initialSemesters={[refreshedSemester]}
      />,
    );

    expect(screen.getByRole("row", { name: /2031\/2032.*Genap/ })).toBeVisible();
    expect(screen.queryByText("Belum ada semester.")).not.toBeInTheDocument();
  });

  it("keeps a new create draft when a delayed semester deletion succeeds", async () => {
    const user = userEvent.setup();
    const target = semester(4, { startYear: 2025, term: "Genap" });
    const { actions } = renderScreen([target]);

    let resolveDelete:
      | ((result: Awaited<ReturnType<SemesterScreenActions["remove"]>>) => void)
      | undefined;

    actions.remove = () =>
      new Promise((resolve) => {
        resolveDelete = resolve;
      });

    await user.click(screen.getByRole("button", { name: "Hapus Semester Genap 2025/2026" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));
    await user.click(screen.getByRole("button", { name: "Tutup dialog" }));
    await user.click(screen.getByRole("button", { name: "Tambah semester" }));
    await user.clear(screen.getByLabelText("Tahun mulai"));
    await user.type(screen.getByLabelText("Tahun mulai"), "2032");

    if (!resolveDelete) throw new Error("The delete action did not start.");

    resolveDelete({ ok: true, data: { id: target.id } });

    expect(await screen.findByText("Semester Genap 2025/2026 berhasil dihapus.")).toBeVisible();
    expect(await screen.findByLabelText("Tahun mulai")).toHaveValue(2032);
  });

  it("keeps a new create draft when a delayed semester deletion fails", async () => {
    const user = userEvent.setup();
    const target = semester(4, { startYear: 2025, term: "Genap" });
    const { actions } = renderScreen([target]);

    let resolveDelete:
      | ((result: Awaited<ReturnType<SemesterScreenActions["remove"]>>) => void)
      | undefined;

    actions.remove = () =>
      new Promise((resolve) => {
        resolveDelete = resolve;
      });

    await user.click(screen.getByRole("button", { name: "Hapus Semester Genap 2025/2026" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));
    await user.click(screen.getByRole("button", { name: "Tutup dialog" }));
    await user.click(screen.getByRole("button", { name: "Tambah semester" }));
    await user.clear(screen.getByLabelText("Tahun mulai"));
    await user.type(screen.getByLabelText("Tahun mulai"), "2032");

    if (!resolveDelete) throw new Error("The delete action did not start.");

    resolveDelete({
      ok: false,
      error: { code: "MASTER_IN_USE", message: "Semester memiliki kelas." },
    });

    await waitFor(() => {
      expect(screen.getByRole("region", { name: "Daftar semester" })).toHaveAttribute(
        "aria-busy",
        "false",
      );
    });

    expect(screen.getByLabelText("Tahun mulai")).toHaveValue(2032);
    expect(screen.queryByText("Semester memiliki kelas.")).not.toBeInTheDocument();
  });

  it("shows the server read error instead of an empty-list message", () => {
    renderScreen([], "Daftar semester belum dapat dimuat.");

    expect(screen.getByRole("alert")).toHaveTextContent("Daftar semester belum dapat dimuat.");
    expect(screen.queryByText("Belum ada semester.")).not.toBeInTheDocument();
  });
});
