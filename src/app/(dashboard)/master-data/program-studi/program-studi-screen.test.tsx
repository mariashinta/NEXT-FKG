// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { ProgramDto } from "@/modules/master-data";
import { ProgramStudiScreen } from "./program-studi-screen";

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

function renderScreen(
  initialPrograms: ProgramDto[] = [existingProgram],
  props: {
    initialSearch?: string;
    initialLevel?: string;
    initialPage?: number;
    isLoading?: boolean;
    loadError?: string | null;
  } = {},
): void {
  render(<ProgramStudiScreen initialPrograms={initialPrograms} {...props} />);
}

describe("Program Studi screen", () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState(window.history.state, "", "/master-data/program-studi");
  });

  it("AC-UI-001.05 aligns the catalog header, toolbar, table, and dialog pattern", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByText("Data master")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Program Studi" })).toBeVisible();
    expect(
      screen.getByText("Kelola program pendidikan PPDGS, Magister, dan Doktoral."),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Mode demo. Data di bawah ini adalah contoh, dan perubahan hilang saat halaman dimuat ulang.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("searchbox", { name: "Cari kode atau nama program studi" }),
    ).toBeVisible();
    expect(screen.getByLabelText("Filter jenjang")).toBeVisible();
    expect(screen.getByRole("table", { name: "Daftar program studi" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Kapasitas" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));

    expect(screen.getByRole("dialog", { name: "Tambah program studi" })).toBeVisible();
    expect(screen.getByLabelText("Kode")).toBeVisible();
    expect(screen.getByRole("button", { name: "Simpan program studi" })).toBeVisible();
  });

  it("review F1 tells administrators sample data and edits are temporary", () => {
    renderScreen();

    expect(
      screen.getByText(
        "Mode demo. Data di bawah ini adalah contoh, dan perubahan hilang saat halaman dimuat ulang.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Tambah program studi" })).toBeVisible();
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

    expect(screen.getByRole("dialog", { name: "Rincian program studi" })).toHaveTextContent(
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
    const { rerender } = render(<ProgramStudiScreen initialPrograms={[]} isLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar program studi");
    expect(screen.queryByText("Belum ada program studi.")).not.toBeInTheDocument();

    rerender(
      <ProgramStudiScreen
        initialPrograms={[existingProgram]}
        loadError="Daftar program studi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi."
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Daftar program studi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.",
    );
    expect(screen.queryByText("1 program studi terdaftar")).not.toBeInTheDocument();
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

  it("filters programs and keeps pagination in the URL", async () => {
    const user = userEvent.setup();

    const programs = [
      ...Array.from({ length: 25 }, (_, index) => program(index + 1)),
      program(99, "S2-P99"),
    ];

    renderScreen(programs);

    expect(screen.getByRole("row", { name: /S2-P25/ })).toBeVisible();
    expect(screen.queryByRole("row", { name: /S2-P99/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Halaman berikutnya" }));
    expect(screen.getByRole("row", { name: /S2-P99/ })).toBeVisible();
    expect(new URLSearchParams(window.location.search).get("page")).toBe("2");

    await user.type(
      screen.getByRole("searchbox", { name: "Cari kode atau nama program studi" }),
      "P99",
    );

    expect(screen.getByRole("row", { name: /S2-P99.*Program Studi 99/ })).toBeVisible();
    expect(screen.queryByRole("row", { name: /S2-P1/ })).not.toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("search")).toBe("P99");
    expect(new URLSearchParams(window.location.search).get("page")).toBeNull();
  });
});
