import { describe, expect, it } from "vitest";
import { studentChangesSchema } from "./schemas";

describe("student change schema", () => {
  it("review F2 rejects empty patches and leaves omitted status undefined", () => {
    const empty = studentChangesSchema.safeParse({});
    const named = studentChangesSchema.safeParse({ name: "Baru" });

    expect(empty.success).toBe(false);
    expect(named).toMatchObject({ success: true, data: { name: "Baru" } });

    const status = named.success ? named.data.status : "invalid";

    expect(status).toBeUndefined();
  });
});
