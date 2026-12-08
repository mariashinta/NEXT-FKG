// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { DashboardNavigation } from "./dashboard-navigation";

describe("Administrator workspace navigation", () => {
  afterEach(() => cleanup());

  it("AC-AUTH-001.03 opens and closes the mobile navigation drawer", async () => {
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
      render(<DashboardNavigation />);

      const menuButton = screen.getByRole("button", { name: "Menu" });
      expect(menuButton).toHaveAttribute("aria-expanded", "false");
      await user.click(menuButton);

      const panel = screen.getByRole("dialog", { name: "Menu Administrator" });
      expect(panel).toBeVisible();
      expect(within(panel).getByRole("link", { name: "Data Master" })).toHaveAttribute(
        "href",
        "/master-data/program-studi",
      );
      expect(menuButton).toHaveAttribute("aria-expanded", "true");

      const closeButton = within(panel).getByRole("button", { name: "Tutup panel navigasi" });
      expect(closeButton).toHaveFocus();

      await user.tab({ shift: true });
      const lastLink = within(panel).getByRole("link", { name: "Arsip" });
      expect(lastLink).toHaveFocus();
      await user.tab();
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

  it("links to the Tahun Ajaran management screen without a standalone Formulir Nilai entry", () => {
    render(<DashboardNavigation />);

    const semesterLink = screen
      .getAllByRole("link", { name: "Tahun Ajaran" })
      .find((link) => link.getAttribute("href") === "/master-data/tahun-ajaran");

    expect(semesterLink).toBeDefined();

    const standaloneGradeFormLinks = screen
      .getAllByRole("link")
      .filter(
        (link) =>
          link.getAttribute("href") === "/operasional/formulir-nilai" ||
          /Dokumen Operasional|Formulir Nilai/i.test(link.textContent ?? ""),
      );

    expect(standaloneGradeFormLinks).toHaveLength(0);
  });
});
