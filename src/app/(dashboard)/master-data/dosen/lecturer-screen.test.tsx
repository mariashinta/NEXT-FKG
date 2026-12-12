// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it } from "vitest";
import type { LecturerDto } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import { LecturerScreen } from "./lecturer-screen";
import type { LecturerScreenActions } from "./lecturer-screen";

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

const existingLecturers = [lecturer(1), lecturer(2, { active: false })];

function changeField(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function renderScreen(
  initialLecturers: LecturerDto[] = existingLecturers,
  searchParams = "",
  onUrlUpdate?: (searchParams: URLSearchParams) => void,
  initialPage: { page: number; limit: number; total: number } = {
    page: 1,
    limit: 10,
    total: initialLecturers.length,
  },
): void {
  const departments = [...new Set(initialLecturers.map((item) => item.department))].sort();
  const actions = createActions(initialLecturers);

  render(
    <LecturerScreen
      actions={actions}
      departments={departments}
      initialLecturers={initialLecturers}
      initialPage={initialPage}
    />,
    {
      wrapper: withNuqsTestingAdapter({
        searchParams,
        onUrlUpdate: ({ searchParams: updatedSearchParams }) => onUrlUpdate?.(updatedSearchParams),
      }),
    },
  );
}

function createActions(initialLecturers: LecturerDto[]): LecturerScreenActions {
  const records = [...initialLecturers];
  let nextId = 10;

  return {
    async create(input) {
      if (records.some((item) => item.nip === input.nip)) {
        return failure("CONFLICT", "NIP sudah digunakan dosen lain. NIP harus unik.");
      }

      const created = lecturer(nextId++, {
        ...input,
        id: `30000000-0000-4000-8000-${String(nextId).padStart(12, "0")}`,
      });

      records.push(created);

      return success(created);
    },
    async update(id, changes) {
      const index = records.findIndex((item) => item.id === id);
      const existing = records[index];

      if (!existing) return failure("NOT_FOUND", "Dosen tidak ditemukan.");

      if (records.some((item) => item.id !== id && item.nip === changes.nip)) {
        return failure("CONFLICT", "NIP sudah digunakan dosen lain. NIP harus unik.");
      }

      const updated = { ...existing, ...changes, updatedAt: "2026-11-23T02:00:00Z" };
      records[index] = updated;

      return success(updated);
    },
    async remove(id) {
      if (id === existingLecturers[0].id) {
        return failure("MASTER_IN_USE", "Dosen masih ditugaskan dan tidak dapat dihapus.");
      }

      const index = records.findIndex((item) => item.id === id);

      if (index < 0) return failure("NOT_FOUND", "Dosen tidak ditemukan.");

      records.splice(index, 1);

      return success({ id });
    },
  };
}

describe("Lecturer screen", () => {
  afterEach(cleanup);

  it("AC-MD-006.01 creates an active lecturer and shows it in the list", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah dosen" }));
    changeField("NIP", "198001012010011001");
    changeField("Nama dosen", "drg. Sari Wulandari, Sp.KG");
    changeField("Departemen", "Konservasi Gigi");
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
    changeField("NIP", existingLecturers[0].nip);
    changeField("Nama dosen", "drg. Dosen Baru");
    changeField("Departemen", "Periodonsia");
    await user.click(screen.getByRole("button", { name: "Simpan dosen" }));

    expect(
      await screen.findByText("NIP sudah digunakan dosen lain. NIP harus unik."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Batal" }));

    await user.click(screen.getByRole("button", { name: "Ubah 197905122006042003" }));
    changeField("NIP", existingLecturers[0].nip);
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

    changeField("Nama dosen", "drg. Maya Putri, Sp.KG, Ph.D.");
    await user.click(within(dialog).getByRole("button", { name: "Simpan perubahan" }));

    expect(
      await screen.findByRole("row", {
        name: /197808122003121002.*drg\. Maya Putri, Sp\.KG, Ph\.D\..*Periodonsia.*Aktif/,
      }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Ubah 197808122003121002" }));
    await user.selectOptions(screen.getByLabelText("Status dosen"), "false");
    await user.click(screen.getByRole("button", { name: "Simpan perubahan" }));
    expect(
      await screen.findByRole("row", {
        name: /197808122003121002.*drg\. Maya Putri, Sp\.KG, Ph\.D\..*Periodonsia.*Tidak aktif/,
      }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Ubah 197905122006042003" }));
    changeField("Nama dosen", "drg. R. Aditya, Sp.KG, M.Kes");
    await user.click(screen.getByRole("button", { name: "Simpan perubahan" }));
    expect(
      await screen.findByRole("row", {
        name: /197905122006042003.*drg\. R\. Aditya, Sp\.KG, M\.Kes.*Konservasi Gigi.*Tidak aktif/,
      }),
    ).toBeVisible();
  });

  it("AC-MD-006.04 deletes an unassigned lecturer and keeps an assigned row after refusal", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah dosen" }));
    changeField("NIP", "198001012010011001");
    changeField("Nama dosen", "drg. Sari Wulandari, Sp.KG");
    changeField("Departemen", "Konservasi Gigi");
    await user.click(screen.getByRole("button", { name: "Simpan dosen" }));
    expect(
      await screen.findByRole("row", { name: /198001012010011001.*drg\. Sari Wulandari/ }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Hapus 198001012010011001" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));
    expect(
      screen.queryByRole("row", { name: /198001012010011001.*drg\. Sari Wulandari/ }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hapus 197808122003121002" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(
      await screen.findByText("Dosen masih ditugaskan dan tidak dapat dihapus."),
    ).toBeVisible();
    expect(screen.getByRole("row", { name: /197808122003121002.*drg\. Maya Putri/ })).toBeVisible();
  });

  it("shows an empty state when there are no lecturers", () => {
    renderScreen([]);

    expect(screen.getByText("Belum ada data dosen.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Tambah dosen" })).toBeVisible();
  });

  it("AC-UI-001.06 follows the mockup toolbar without the summary cards", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByRole("searchbox", { name: "Cari NIP atau nama" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Filter departemen" })).toBeVisible();
    expect(screen.queryByText("Total dosen")).not.toBeInTheDocument();
    expect(screen.queryByText("Dosen aktif")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tambah dosen" }));
    expect(screen.getByLabelText("Status dosen")).toHaveValue("true");
  });

  it("AC-MD-007.01 links the lecturer screen to lecturer imports", () => {
    renderScreen();

    expect(screen.getByRole("link", { name: "Impor dosen" })).toHaveAttribute(
      "href",
      "/master-data/dosen/impor",
    );
  });

  it("FE-S1-11 restores lecturer search, department, and page from the URL", () => {
    const matchingLecturers = Array.from({ length: 12 }, (_, index) =>
      lecturer(index + 3, {
        nip: `2026-${String(index).padStart(4, "0")}`,
        name: `Faculty Lecturer ${index}`,
        department: "Periodonsia",
      }),
    );

    renderScreen(
      matchingLecturers.slice(10),
      "?search=Faculty&department=Periodonsia&page=2",
      undefined,
      { page: 2, limit: 10, total: 12 },
    );

    expect(screen.getByRole("searchbox", { name: "Cari NIP atau nama" })).toHaveValue("Faculty");
    expect(screen.getByRole("combobox", { name: "Filter departemen" })).toHaveValue("Periodonsia");
    expect(screen.getByText("Halaman 2 dari 2")).toBeVisible();
    expect(screen.getByRole("row", { name: /2026-0010.*Faculty Lecturer 10/ })).toBeVisible();
    expect(
      screen.queryByRole("row", { name: /2026-0000.*Faculty Lecturer 0/ }),
    ).not.toBeInTheDocument();
  });

  it("FE-S1-11 clears a stale department URL", async () => {
    const urlUpdates: URLSearchParams[] = [];
    renderScreen([], "?department=Departemen+Lama", (params) => urlUpdates.push(params), {
      page: 1,
      limit: 10,
      total: 0,
    });

    await waitFor(() => {
      expect(screen.getByRole("combobox", { name: "Filter departemen" })).toHaveValue("");
      expect(urlUpdates.at(-1)?.get("department")).toBeNull();
    });
  });
});
