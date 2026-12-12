// @vitest-environment jsdom

import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { existingStudent, program, renderScreen } from "./mahasiswa-screen-fixtures";

describe("Mahasiswa filters", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.06 renders the mockup filters and prefills them from the URL", () => {
    renderScreen({
      initialProgramId: program.id,
      initialSearch: "Rani",
      initialStatus: "cuti",
      initialStudents: [existingStudent],
      total: 1,
    });

    expect(screen.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" })).toHaveValue(
      "Rani",
    );
    expect(screen.getByRole("combobox", { name: "Filter program studi" })).toHaveValue(program.id);
    expect(screen.getByRole("combobox", { name: "Filter status" })).toHaveValue("cuti");
  });

  it("AC-UI-001.06 distinguishes an empty list from a filtered list", () => {
    renderScreen({ initialSearch: "Tidak ada", total: 0 });

    expect(screen.getByText("Mahasiswa tidak ditemukan.")).toBeVisible();
    expect(
      screen.getByText("Ubah kata kunci, program studi, atau status, lalu coba lagi."),
    ).toBeVisible();
  });
});
