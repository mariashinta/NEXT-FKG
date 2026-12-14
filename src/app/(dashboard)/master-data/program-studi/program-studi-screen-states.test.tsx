// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ProgramStudiLoading } from "./program-studi-loading";
import { existingProgram, program, renderScreen } from "./program-studi-screen.test-utils";

describe("Program Studi screen states", () => {
  afterEach(cleanup);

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

    renderScreen([], {
      loadError: "Daftar program studi belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.",
    });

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
});
