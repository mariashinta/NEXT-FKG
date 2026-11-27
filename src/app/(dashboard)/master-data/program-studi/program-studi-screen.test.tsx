// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import { ProgramStudiScreen } from "./program-studi-screen";
import type { ProgramStudiScreenActions, ProgramStudiScreenProps } from "./program-studi-screen";

function program(index: number, code = `S2-P${index}`): ProgramDto {
  const timestamp = "2026-11-22T02:00:00Z";

  return {
    id: `10000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    code,
    name: `Program Studi ${index}`,
    level: index % 2 === 0 ? "S2" : "PPDGS",
    defaultCapacity: 20 + index,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

const existingProgram: ProgramDto = {
  ...program(1, "S2-MIKG"),
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
};

function createActions(initialPrograms: ProgramDto[]): ProgramStudiScreenActions {
  let programs = [...initialPrograms];
  let createdIndex = 1000;

  return {
    async get(id) {
      const found = programs.find((candidate) => candidate.id === id);

      return found
        ? { ok: true, data: found }
        : { ok: false, error: { code: "NOT_FOUND", message: "Program studi tidak ditemukan." } };
    },
    async save(existing, input: ProgramInput) {
      const timestamp = "2026-11-22T03:00:00Z";

      const saved: ProgramDto = {
        id: existing?.id ?? program(++createdIndex, input.code).id,
        createdAt: existing?.createdAt ?? timestamp,
        updatedAt: timestamp,
        ...input,
      };

      programs = [...programs.filter((candidate) => candidate.id !== saved.id), saved];

      return { ok: true, data: saved };
    },
    async remove() {
      return {
        ok: false,
        error: {
          code: "MASTER_IN_USE",
          message: "Program studi masih digunakan dan tidak dapat dihapus.",
        },
      };
    },
  };
}

function renderScreen(
  initialPrograms: ProgramDto[] = [existingProgram],
  props: Partial<Omit<ProgramStudiScreenProps, "initialPrograms" | "actions">> = {},
): void {
  render(
    <ProgramStudiScreen
      actions={createActions(initialPrograms)}
      initialPrograms={initialPrograms}
      {...props}
    />,
  );
}

describe("Program Studi screen", () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState(window.history.state, "", "/master-data/program-studi");
  });

  it("does not show required-field errors before the form is submitted", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("AC-MD-001.01 creates a valid program and shows it in the list", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    await user.type(screen.getByLabelText("Kode"), "S3-BIO");
    await user.type(screen.getByLabelText("Nama program studi"), "Biologi Oral");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S3");
    await user.type(screen.getByLabelText("Kapasitas"), "24");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(await screen.findByRole("row", { name: /S3-BIO.*Biologi Oral.*S3.*24/ })).toBeVisible();
  });

  it("AC-MD-001.02 updates a program and shows its latest details", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Ubah S2-MIKG" }));
    const nameInput = screen.getByLabelText("Nama program studi");
    await user.clear(nameInput);
    await user.type(nameInput, "Magister Kedokteran Gigi Klinis");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    const updatedRow = await screen.findByRole("row", {
      name: /S2-MIKG.*Magister Kedokteran Gigi Klinis/,
    });

    await user.click(within(updatedRow).getByRole("button", { name: "Lihat S2-MIKG" }));

    expect(await screen.findByRole("dialog", { name: "Rincian program studi" })).toHaveTextContent(
      "Magister Kedokteran Gigi Klinis",
    );
  });

  it("AC-MD-001.03 explains required fields and rejects invalid capacity", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(await screen.findByText("Kode program studi wajib diisi.")).toBeVisible();
    expect(screen.getByText("Nama program studi wajib diisi.")).toBeVisible();
    expect(screen.getByText("Jenjang harus PPDGS, S2, atau S3.")).toBeVisible();
    expect(screen.getByText("Kapasitas wajib berupa angka.")).toBeVisible();

    await user.type(screen.getByLabelText("Kode"), "S2-VALID");
    await user.type(screen.getByLabelText("Nama program studi"), "Program Valid");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S2");
    await user.type(screen.getByLabelText("Kapasitas"), "0");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(await screen.findByText("Kapasitas harus lebih besar dari nol.")).toBeVisible();
    expect(screen.queryByRole("row", { name: /S2-VALID/ })).not.toBeInTheDocument();
  });

  it("AC-MD-001.04 keeps a referenced program when deletion is refused", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Hapus S2-MIKG" }));
    expect(screen.getByRole("dialog", { name: "Konfirmasi penghapusan" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(
      await screen.findByText("Program studi masih digunakan dan tidak dapat dihapus."),
    ).toBeVisible();
    expect(screen.getByRole("row", { name: /S2-MIKG/ })).toBeVisible();
  });

  it("shows the empty state and lets the administrator add the first program", async () => {
    const user = userEvent.setup();
    renderScreen([]);

    expect(screen.getByText("Belum ada program studi.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    expect(screen.getByRole("dialog", { name: "Tambah program studi" })).toBeVisible();
    await user.type(screen.getByLabelText("Kode"), "S2-NEW");
    await user.type(screen.getByLabelText("Nama program studi"), "Program Baru");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S2");
    await user.type(screen.getByLabelText("Kapasitas"), "20");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(screen.getByRole("row", { name: /S2-NEW/ })).toBeVisible();
  });

  it("moves focus into the dialog, traps Tab, and restores focus when it closes", async () => {
    const user = userEvent.setup();
    renderScreen();

    const addButton = screen.getByRole("button", { name: "Tambah program studi" });
    await user.click(addButton);

    const codeInput = screen.getByLabelText("Kode");
    expect(codeInput).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Tutup dialog" })).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Simpan program studi" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(addButton).toHaveFocus();
  });

  it("shows loading and load-error states distinctly from an empty list", () => {
    const { rerender } = render(
      <ProgramStudiScreen actions={createActions([])} initialPrograms={[]} isLoading />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar program studi");
    expect(screen.queryByText("Belum ada program studi.")).not.toBeInTheDocument();

    rerender(
      <ProgramStudiScreen
        actions={createActions([existingProgram])}
        initialPrograms={[existingProgram]}
        loadError="Daftar program studi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi."
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Daftar program studi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.",
    );
    expect(screen.queryByText("1 program studi ditemukan")).not.toBeInTheDocument();
    expect(screen.queryByText("1 total")).not.toBeInTheDocument();
  });

  it("preserves URL filters while the loading screen is mounted", () => {
    window.history.replaceState(
      window.history.state,
      "",
      "/master-data/program-studi?search=IKG&page=2",
    );

    renderScreen([], { isLoading: true });

    expect(window.location.search).toBe("?search=IKG&page=2");
  });

  it("preserves active filters in server-backed pagination links", () => {
    const programs = [
      ...Array.from({ length: 25 }, (_, index) => program(index + 1)),
      program(99, "S2-P99"),
    ];

    renderScreen(programs.slice(0, 25), {
      initialLevel: "S2",
      initialSearch: "P99",
      pageSize: 25,
      totalPrograms: 26,
    });

    expect(screen.getByRole("row", { name: /S2-P25/ })).toBeVisible();
    expect(screen.queryByRole("row", { name: /S2-P99/ })).not.toBeInTheDocument();

    expect(
      screen.getByRole("searchbox", { name: "Cari kode atau nama program studi" }),
    ).toHaveValue("P99");
    expect(screen.getByRole("combobox", { name: "Filter jenjang" })).toHaveValue("S2");
    expect(screen.getByRole("link", { name: "Halaman berikutnya" })).toHaveAttribute(
      "href",
      "/master-data/program-studi?page=2&search=P99&level=S2",
    );
  });
});
