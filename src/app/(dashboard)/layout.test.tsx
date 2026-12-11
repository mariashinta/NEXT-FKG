// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SignOutActionState } from "@/app/actions/identity-handler";
import { DashboardNavigation, MobileAdminNavigation } from "./dashboard-navigation";

const signOutAction = vi.fn<
  (state: SignOutActionState, formData: FormData) => Promise<SignOutActionState>
>(async () => ({
  ok: true,
  data: null,
}));

describe("Administrator workspace navigation", () => {
  afterEach(() => cleanup());

  it("AC-UI-001.01 AC-AUTH-001.03 opens and closes the mobile navigation drawer", async () => {
    const originalShowModal = Object.getOwnPropertyDescriptor(
      HTMLDialogElement.prototype,
      "showModal",
    );

    const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");

    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute("open", "");
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute("open");
        this.dispatchEvent(new Event("close"));
      },
    });

    try {
      const user = userEvent.setup();
      render(<MobileAdminNavigation signOutAction={signOutAction} />);

      const menuButton = screen.getByRole("button", { name: "Menu" });
      expect(menuButton).toHaveAttribute("aria-expanded", "false");
      await user.click(menuButton);

      const panel = screen.getByRole("dialog", { name: "Menu Administrator" });
      expect(panel).toBeVisible();
      expect(within(panel).getByRole("link", { name: "Program Studi" })).toHaveAttribute(
        "href",
        "/master-data/program-studi",
      );
      expect(menuButton).toHaveAttribute("aria-expanded", "true");

      const closeButton = within(panel).getByRole("button", { name: "Tutup panel navigasi" });
      expect(closeButton).toHaveFocus();

      await user.tab();
      const brandLink = within(panel).getAllByRole("link")[0];
      expect(brandLink).toHaveAttribute("href", "/dashboard");
      expect(brandLink).toHaveFocus();
      await user.tab({ shift: true });
      expect(closeButton).toHaveFocus();
      await user.click(closeButton);

      expect(menuButton).toHaveAttribute("aria-expanded", "false");
      expect(menuButton).toHaveFocus();
    } finally {
      if (originalShowModal) {
        Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShowModal);
      } else {
        Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
      }

      if (originalClose) {
        Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
      } else {
        Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
      }
    }
  });

  it("AC-UI-001.01 links workspace and data master groups to production routes", () => {
    render(<DashboardNavigation />);

    const expectedLinks = [
      ["Dashboard", "/dashboard"],
      ["Manajemen Kelas", "/kelas"],
      ["Arsip", "/arsip/verifikasi"],
      ["Program Studi", "/master-data/program-studi"],
      ["Tahun Ajaran & Semester", "/master-data/tahun-ajaran"],
      ["Mata Kuliah", "/master-data/mata-kuliah"],
      ["Mahasiswa", "/master-data/mahasiswa"],
      ["Dosen", "/master-data/dosen"],
    ] as const;

    for (const [name, href] of expectedLinks) {
      const links = screen.getAllByRole("link", { name });

      expect(links.length).toBeGreaterThan(0);

      for (const link of links) {
        expect(link).toHaveAttribute("href", href);
      }
    }
  });
});
