// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it } from "vitest";
import type { ProgramDto } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import { ProgramStudiLoading } from "./program-studi-loading";
import { ProgramStudiScreen } from "./program-studi-screen";
import type { ProgramStudiScreenActions } from "./program-studi-screen";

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

type RenderOptions = {
  initialLevel?: string;
  initialPage?: { page: number; limit: number; total: number };
  initialSearch?: string;
  loadError?: string | null;
  onUrlUpdate?: (searchParams: URLSearchParams) => void;
  searchParams?: string;
};

function createActions(initialPrograms: ProgramDto[]): ProgramStudiScreenActions {
  const records = [...initialPrograms];
  let nextId = 10;

  return {
    async create(input) {
      if (records.some((item) => item.code === input.code)) {
        return failure("CONFLICT", "Kode program studi sudah digunakan.");
      }

      const created = { ...program(nextId++, input.code), ...input };

      records.push(created);

      return success(created);
    },
    async remove(id) {
      if (id === existingProgram.id) {
        return failure("MASTER_IN_USE", "Program studi masih digunakan dan tidak dapat dihapus.");
      }

      const index = records.findIndex((item) => item.id === id);

      if (index < 0) return failure("NOT_FOUND", "Program studi tidak ditemukan.");

      records.splice(index, 1);

      return success({ id });
    },
    async update(id, changes) {
      const index = records.findIndex((item) => item.id === id);
      const existing = records[index];

      if (!existing) return failure("NOT_FOUND", "Program studi tidak ditemukan.");

      if (records.some((item) => item.id !== id && item.code === changes.code)) {
        return failure("CONFLICT", "Kode program studi sudah digunakan.");
      }

      const updated = { ...existing, ...changes, updatedAt: "2026-11-23T02:00:00Z" };

      records[index] = updated;

      return success(updated);
    },
  };
}

function renderScreen(
  initialPrograms: ProgramDto[] = [existingProgram],
  options: RenderOptions = {},
): ProgramStudiScreenActions {
  const actions = createActions(initialPrograms);

  render(
    <ProgramStudiScreen
      actions={actions}
      initialLevel={options.initialLevel ?? ""}
      initialPage={options.initialPage ?? { page: 1, limit: 25, total: initialPrograms.length }}
      initialPrograms={initialPrograms}
      initialSearch={options.initialSearch ?? ""}
      loadError={options.loadError}
    />,
    {
      wrapper: withNuqsTestingAdapter({
        searchParams: options.searchParams ?? "",
        onUrlUpdate: ({ searchParams }) => options.onUrlUpdate?.(searchParams),
      }),
    },
  );

  return actions;
}

function changeField(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("Program Studi screen", () => {
  afterEach(cleanup);

  it("AC-UI-001.05 aligns the catalog header, toolbar, table, and dialog pattern", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByText("Data master")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Program Studi" })).toBeVisible();
    expect(
      screen.getByText("Kelola program pendidikan PPDGS, Magister, dan Doktoral."),
    ).toBeVisible();
    expect(screen.queryByText(/Mode demo/)).not.toBeInTheDocument();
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

  it("AC-MD-001.01 creates a program through the action and shows the saved row", async () => {
    const user = userEvent.setup();
    const urlUpdates: URLSearchParams[] = [];
    renderScreen([existingProgram], {
      onUrlUpdate: (searchParams) => urlUpdates.push(searchParams),
    });

    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    changeField("Kode", "S3-BIO");
    changeField("Nama program studi", "Biologi Oral");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S3");
    changeField("Kapasitas", "24");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(await screen.findByRole("row", { name: /S3-BIO.*Biologi Oral.*S3.*24/ })).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(urlUpdates.at(-1)?.get("search")).toBe("S3-BIO");
    });
  });

  it("AC-MD-001.02 updates a program and shows its latest row and details", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Ubah S2-MIKG" }));
    changeField("Nama program studi", "Magister Kedokteran Gigi Klinis");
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

    changeField("Kode", "S2-VALID");
    changeField("Nama program studi", "Program Valid");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S2");
    changeField("Kapasitas", "0");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(await screen.findByText("Kapasitas harus lebih besar dari nol.")).toBeVisible();
    expect(screen.queryByRole("row", { name: /S2-VALID/ })).not.toBeInTheDocument();
  });

  it("AC-MD-001.03 shows the duplicate-code refusal and keeps the draft", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    changeField("Kode", existingProgram.code);
    changeField("Nama program studi", "Program Kedua");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S3");
    changeField("Kapasitas", "30");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    const dialog = screen.getByRole("dialog", { name: "Tambah program studi" });

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Kode program studi sudah digunakan.",
    );
    expect(within(dialog).getByLabelText("Kode")).toHaveValue(existingProgram.code);
    expect(within(dialog).getByLabelText("Nama program studi")).toHaveValue("Program Kedua");
  });

  it("AC-MD-001.04 keeps a referenced program when the action refuses deletion", async () => {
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

  it("AC-MD-001.04 deletes an unused program and removes its row", async () => {
    const user = userEvent.setup();
    const deletable = program(2, "S2-HAPUS");
    renderScreen([existingProgram, deletable]);

    await user.click(screen.getByRole("button", { name: "Hapus S2-HAPUS" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    await waitFor(() => {
      expect(screen.queryByRole("row", { name: /S2-HAPUS/ })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("row", { name: /S2-MIKG/ })).toBeVisible();
  });

  it("shows the empty state and lets the administrator add the first program", async () => {
    const user = userEvent.setup();
    renderScreen([]);

    expect(screen.getByText("Belum ada program studi.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    changeField("Kode", "S2-NEW");
    changeField("Nama program studi", "Program Baru");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S2");
    changeField("Kapasitas", "20");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(await screen.findByRole("row", { name: /S2-NEW/ })).toBeVisible();
  });

  it("shows the no-match empty state for a live search with no results", () => {
    renderScreen([], { initialSearch: "TIDAK-ADA", searchParams: "?search=TIDAK-ADA" });

    expect(screen.getByText("Program studi tidak ditemukan.")).toBeVisible();
    expect(screen.queryByText("Belum ada program studi.")).not.toBeInTheDocument();
  });

  it("shows loading and load-error states distinctly from an empty list", () => {
    render(<ProgramStudiLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar program studi");
    expect(screen.queryByText("Belum ada program studi.")).not.toBeInTheDocument();

    cleanup();

    const actions = createActions([existingProgram]);

    render(
      <ProgramStudiScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 0 }}
        initialPrograms={[]}
        loadError="Daftar program studi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi."
      />,
      { wrapper: withNuqsTestingAdapter({ searchParams: "" }) },
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Daftar program studi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.",
    );
    expect(screen.queryByText("Belum ada program studi.")).not.toBeInTheDocument();
    expect(screen.queryByText(/Menampilkan/)).not.toBeInTheDocument();
  });

  it("restores search, level, and page from the URL", () => {
    renderScreen([program(12, "S2-P12")], {
      initialLevel: "S2",
      initialPage: { page: 2, limit: 25, total: 30 },
      initialSearch: "Faculty",
      searchParams: "?search=Faculty&level=S2&page=2",
    });

    expect(
      screen.getByRole("searchbox", { name: "Cari kode atau nama program studi" }),
    ).toHaveValue("Faculty");
    expect(screen.getByLabelText("Filter jenjang")).toHaveValue("S2");
    expect(screen.getByText("Halaman 2 dari 2")).toBeVisible();
    expect(screen.getByText("Menampilkan 26–30 dari 30 program studi")).toBeVisible();
  });

  it("moves search, level, and pagination changes into the URL", async () => {
    const user = userEvent.setup();
    const urlUpdates: URLSearchParams[] = [];
    renderScreen([existingProgram], {
      initialPage: { page: 1, limit: 25, total: 30 },
      onUrlUpdate: (searchParams) => urlUpdates.push(searchParams),
    });

    await user.click(screen.getByRole("button", { name: "Halaman berikutnya" }));
    await waitFor(() => expect(urlUpdates.at(-1)?.get("page")).toBe("2"));

    await user.type(
      screen.getByRole("searchbox", { name: "Cari kode atau nama program studi" }),
      "MIKG",
    );
    await waitFor(() => expect(urlUpdates.at(-1)?.get("search")).toBe("MIKG"));
    await waitFor(() => expect(urlUpdates.at(-1)?.get("page")).toBeNull());

    await user.selectOptions(screen.getByLabelText("Filter jenjang"), "S2");
    await waitFor(() => expect(urlUpdates.at(-1)?.get("level")).toBe("S2"));
  });

  it("keeps the form draft when the action reports an expired session", async () => {
    const user = userEvent.setup();
    const actions = createActions([]);

    actions.create = async () =>
      failure("UNAUTHENTICATED", "Sesi tidak berlaku. Silakan masuk kembali.");

    render(
      <ProgramStudiScreen
        actions={actions}
        initialPage={{ page: 1, limit: 25, total: 0 }}
        initialPrograms={[]}
      />,
      { wrapper: withNuqsTestingAdapter({ searchParams: "" }) },
    );

    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    changeField("Kode", "S2-SESI");
    changeField("Nama program studi", "Program Sesi Berakhir");
    await user.selectOptions(screen.getByLabelText("Jenjang"), "S2");
    changeField("Kapasitas", "24");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));

    expect(await screen.findByText("Sesi tidak berlaku. Silakan masuk kembali.")).toBeVisible();
    expect(screen.getByLabelText("Kode")).toHaveValue("S2-SESI");
    expect(screen.getByRole("dialog", { name: "Tambah program studi" })).toBeVisible();
  });
});
