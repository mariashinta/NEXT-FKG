// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import DosenError from "./error";
import DosenLoading from "./loading";

describe("Dosen route states", () => {
  afterEach(cleanup);

  it("FE-S1-11 renders the lecturer skeleton from the route loading entry point", () => {
    render(<DosenLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Memuat data dosen");
  });

  it("FE-S1-11 shows a route error with a working retry action", async () => {
    const retry = vi.fn<() => void>();
    const user = userEvent.setup();
    render(<DosenError error={new Error("lecturer read failed")} retry={retry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Data dosen belum dapat dimuat.");
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
