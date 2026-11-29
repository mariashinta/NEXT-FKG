import { describe, expect, it } from "vitest";
import { programListNavigationHref } from "./program-studi-list-utils";

describe("Program Studi list navigation", () => {
  it("does not navigate when a create stays on the current page", () => {
    const href = programListNavigationHref(
      { page: 1, search: "", level: "" },
      { page: 1, search: "", level: "" },
    );

    expect(href).toBeNull();
  });

  it("navigates when a created program belongs on another page", () => {
    const href = programListNavigationHref(
      { page: 1, search: "", level: "" },
      { page: 2, search: "", level: "" },
    );

    expect(href).toBe("/master-data/program-studi?page=2");
  });

  it("clears filters when the destination list needs to reveal the created program", () => {
    const href = programListNavigationHref(
      { page: 1, search: "S2-OLD", level: "S2" },
      { page: 1, search: "", level: "" },
    );

    expect(href).toBe("/master-data/program-studi");
  });
});
