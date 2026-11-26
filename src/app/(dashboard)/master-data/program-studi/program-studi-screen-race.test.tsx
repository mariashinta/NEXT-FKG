// @vitest-environment jsdom

import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { ProgramStudiScreen } from "./program-studi-screen";
import type { ProgramStudiScreenActions } from "./program-studi-screen";

const existingProgram: ProgramDto = {
  id: "10000000-0000-4000-8000-000000000001",
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
  createdAt: "2026-11-22T02:00:00Z",
  updatedAt: "2026-11-22T02:00:00Z",
};

function deferred<T>() {
  let resolve!: (value: T) => void;

  const promise = new Promise<T>((finish) => {
    resolve = finish;
  });

  return { promise, resolve };
}

function baseActions(): ProgramStudiScreenActions {
  return {
    async get() {
      return { ok: true, data: existingProgram };
    },
    async save(_program, input: ProgramInput) {
      return { ok: true, data: { ...existingProgram, ...input } };
    },
    async remove(id) {
      return { ok: true, data: { id } };
    },
  };
}

function renderScreen(actions: ProgramStudiScreenActions): void {
  render(<ProgramStudiScreen actions={actions} initialPrograms={[existingProgram]} />);
}

describe("Program Studi dialog races", () => {
  afterEach(cleanup);

  it("keeps the next form draft when an earlier edit finishes", async () => {
    const user = userEvent.setup();
    const save = deferred<Result<ProgramDto>>();
    const actions = baseActions();
    actions.save = () => save.promise;
    renderScreen(actions);

    await user.click(screen.getByRole("button", { name: "Ubah S2-MIKG" }));
    await user.clear(screen.getByLabelText("Nama program studi"));
    await user.type(screen.getByLabelText("Nama program studi"), "Nama hasil edit");
    await user.click(screen.getByRole("button", { name: "Simpan program studi" }));
    await user.click(screen.getByRole("button", { name: "Batal" }));
    await user.click(screen.getByRole("button", { name: "Tambah program studi" }));
    await user.type(screen.getByLabelText("Kode"), "S3-DRAFT");
    await user.type(screen.getByLabelText("Nama program studi"), "Draft berikutnya");

    await act(async () => {
      save.resolve({
        ok: true,
        data: { ...existingProgram, name: "Nama hasil edit" },
      });
    });

    expect(screen.getByRole("dialog", { name: "Tambah program studi" })).toBeVisible();
    expect(screen.getByLabelText("Nama program studi")).toHaveValue("Draft berikutnya");
  });

  it("retries a transient delete failure from the same confirmation dialog", async () => {
    const user = userEvent.setup();
    const actions = baseActions();
    let attempts = 0;
    actions.remove = async (id) => {
      attempts += 1;

      if (attempts === 1) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Kegagalan sementara. Coba lagi." },
        };
      }

      return { ok: true, data: { id } };
    };

    renderScreen(actions);

    const row = screen.getByRole("row", { name: /S2-MIKG/ });
    await user.click(within(row).getByRole("button", { name: "Hapus S2-MIKG" }));
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Kegagalan sementara. Coba lagi.");
    await user.click(screen.getByRole("button", { name: "Konfirmasi hapus" }));

    expect(await screen.findByText("Belum ada program studi.")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
