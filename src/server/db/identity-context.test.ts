import { describe, expect, it } from "vitest";
import { withIdentityRlsContext } from "./identity-context";

describe("identity RLS context", () => {
  it("rejects an invalid Auth user ID before opening a database connection", async () => {
    await expect(withIdentityRlsContext("invalid-id", async () => null)).rejects.toThrow(/UUID/);
  });
});
