// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { DashboardNavigation } from "./dashboard-navigation";
import DashboardLayout from "./layout";

describe("Administrator workspace layout", () => {
  afterEach(() => cleanup());

  it("AC-AUTH-001.03 renders navigation inside the private workspace layout", () => {
    render(
      <DashboardLayout>
        <h1>Dasbor Akademik</h1>
      </DashboardLayout>,
    );

    expect(screen.getByRole("navigation", { name: "Navigasi Administrator" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Dasbor" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("heading", { name: "Dasbor Akademik" })).toBeVisible();
  });

  it("AC-AUTH-001.04 exposes the logout action in the private workspace header", () => {
    render(
      <DashboardLayout>
        <h1>Dasbor Akademik</h1>
      </DashboardLayout>,
    );

    expect(screen.getByRole("button", { name: "Keluar" })).toBeVisible();
  });

  it("AC-AUTH-001.03 opens and closes the mobile navigation drawer", async () => {
    const user = userEvent.setup();
    render(<DashboardNavigation />);

    const menuButton = screen.getByRole("button", { name: "Menu" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await user.click(menuButton);

    const panel = screen.getByRole("complementary", { name: "Menu Administrator" });
    expect(panel).toBeVisible();
    expect(within(panel).getByRole("link", { name: "Data Master" })).toHaveAttribute(
      "href",
      "/master-data/program-studi",
    );
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    const closeButton = within(panel).getByRole("button", { name: "Tutup panel navigasi" });
    expect(closeButton).toHaveFocus();
    await user.keyboard("{Escape}");

    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(menuButton).toHaveFocus();
  });
});
