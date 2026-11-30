import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

it("accepts a Dependabot branch documented by the policy", () => {
  expect(() =>
    execFileSync("node", [
      "scripts/pr-hygiene-hook.mjs",
      "branch",
      "dependabot/bun/bun-minor-and-patch-85d718fbd3",
    ]),
  ).not.toThrow();
});

it("rejects a branch outside the policy", () => {
  expect(() =>
    execFileSync("node", ["scripts/pr-hygiene-hook.mjs", "branch", "bad-branch"]),
  ).toThrow("Nama branch tidak memenuhi aturan pr-hygiene: bad-branch");
});
