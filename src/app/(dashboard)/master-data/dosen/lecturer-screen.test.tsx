// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { LecturerDto } from "@/modules/master-data";
import { LecturerScreen } from "./lecturer-screen";

function lecturer(index: number, overrides: Partial<LecturerDto> = {}): LecturerDto {
  const timestamp = "2026-11-22T02:00:00Z";

  return {
    id: `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    nip: index === 1 ? "197808122003121002" : "197905122006042003",
    name: index === 1 ? "drg. Maya Putri, Sp.KG" : "drg. R. Aditya, Sp.KG",
    department: index === 1 ? "Periodonsia" : "Konservasi Gigi",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}

const existingLecturers = [lecturer(1), lecturer(2)];

function renderScreen(
  initialLecturers: LecturerDto[] = existingLecturers,
  props: { isLoading?: boolean; loadError?: string | null } = {},
): void {
  render(<LecturerScreen initialLecturers={initialLecturers} {...props} />);
}

describe("Lecturer screen", () => {
  afterEach(cleanup);

  it("AC-MD-006.01 creates an active lecturer and shows it in the list", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah dosen" }));
    await user.type(screen.getByLabelText("NIP"), "198001012010011001");
    await user.type(screen.getByLabelText("Nama dosen"), "drg. Sari Wulandari, Sp.KG");
    await user.type(screen.getByLabelText("Departemen"), "Konservasi Gigi");
    await user.click(screen.getByRole("button", { name: "Simpan dosen" }));

    expect(
      await screen.findByRole("row", {
        name: /198001012010011001.*drg\. Sari Wulandari, Sp\.KG.*Konservasi Gigi.*Aktif/,
      }),
    ).toBeVisible();
  });

  it("AC-MD-006.02 rejects duplicate NIP on create and edit with a uniqueness explanation", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah dosen" }));
    await user.type(screen.getByLabelText("NIP"), existingLecturers[0].nip);
    await user.type(screen.getByLabelText("Nama dosen"), "drg. Dosen Baru");
    await user.type(screen.getByLabelText("Departemen"), "Periodonsia");
    await user.click(screen.getByRole("button", { name: "Simpan dosen" }));

    expect(
      await screen.findByText("NIP sudah digunakan dosen lain. NIP harus unik."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Batal" }));

    await user.click(screen.getByRole("button", { name: "Ubah 197905122006042003" }));
    await user.clear(screen.getByLabelText("NIP"));
    await user.type(screen.getByLabelText("NIP"), existingLecturers[0].nip);
    await user.click(screen.getByRole("button", { name: "Simpan perubahan" }));

    expect(
      await screen.findByText("NIP sudah digunakan dosen lain. NIP harus unik."),
    ).toBeVisible();
  });

  it("AC-MD-006.03 opens the edit modal with the two row actions and saves status changes", async () => {
    const user = userEvent.setup();
    renderScreen();

    const row = screen.getByRole("row", { name: /197808122003121002/ });
    expect(within(row).getAllByRole("button")).toHaveLength(2);
    expect(within(row).getByRole("button", { name: "Ubah 197808122003121002" })).toBeVisible();
    expect(within(row).getByRole("button", { name: "Hapus 197808122003121002" })).toBeVisible();

    await user.click(within(row).getByRole("button", { name: "Ubah 197808122003121002" }));

    const dialog = screen.getByRole("dialog", { name: "Ubah data dosen" });
    expect(within(dialog).getByLabelText("NIP")).toHaveValue("197808122003121002");
    expect(within(dialog).getByLabelText("Nama dosen")).toHaveValue("drg. Maya Putri, Sp.KG");
    expect(within(dialog).getByLabelText("Departemen")).toHaveValue("Periodonsia");
    expect(within(dialog).getByLabelText("Status dosen")).toHaveValue("true");

    await user.clear(within(dialog).getByLabelText("Nama dosen"));
    await user.type(within(dialog).getByLabelText("Nama dosen"), "drg. Maya Putri, Sp.KG, Ph.D.");
    await user.selectOptions(within(dialog).getByLabelText("Status dosen"), "false");
    await user.click(within(dialog).getByRole("button", { name: "Simpan perubahan" }));

    expect(
      await screen.findByRole("row", {
        name: /197808122003121002.*drg\. Maya Putri, Sp\.KG, Ph\.D\..*Periodonsia.*Tidak aktif/,
      }),
    ).toBeVisible();
  });

  it("AC-MD-006.04 keeps an assigned lecturer and its assignment history when deletion is refused", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Hapus 197808122003121002" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(
      await screen.findByText("Dosen masih ditugaskan dan tidak dapat dihapus."),
    ).toBeVisible();
    expect(screen.getByRole("row", { name: /197808122003121002.*drg\. Maya Putri/ })).toBeVisible();
    expect(screen.getByText("Riwayat penugasan tetap utuh.")).toBeVisible();
  });

  it("shows a loading state while the lecturer list is loading", () => {
    renderScreen([], { isLoading: true });

    expect(screen.getByRole("status")).toHaveTextContent("Memuat data dosen");
  });

  it("shows a recoverable error when the lecturer list cannot load", () => {
    renderScreen([], { loadError: "Data dosen belum dapat dimuat. Coba lagi." });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Data dosen belum dapat dimuat. Coba lagi.",
    );
  });

  it("shows an empty state when there are no lecturers", () => {
    renderScreen([]);

    expect(screen.getByText("Belum ada data dosen.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tambah dosen" })).toBeVisible();
  });
});
