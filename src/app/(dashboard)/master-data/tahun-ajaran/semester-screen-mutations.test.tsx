// @vitest-environment jsdom

import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { SemesterScreenActions } from "./semester-screen";
import { renderScreen, semester } from "./semester-screen.test-utils";
import { semesterFixtures } from "./semester-fixtures";
import { SemesterScreen } from "./semester-screen";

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
});
