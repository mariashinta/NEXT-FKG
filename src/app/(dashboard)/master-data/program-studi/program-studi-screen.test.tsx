// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it } from "vitest";
import { failure } from "@/modules/shared";
import { ProgramStudiScreen } from "./program-studi-screen";
import {
  changeField,
  createActions,
  existingProgram,
  program,
  renderScreen,
} from "./program-studi-screen.test-utils";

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
