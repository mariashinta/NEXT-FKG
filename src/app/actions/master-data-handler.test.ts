import { describe, expect, it, vi } from "vitest";
import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { createMasterDataActionRunner } from "./master-data-handler";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

describe("master-data action runner", () => {
  it("AC-UMUM.01 rejects unauthorized or invalid-origin actions before calling operation or revalidating", async () => {
    const rejectedCases: Array<Result<never>> = [
      failure("FORBIDDEN", "Origin permintaan tidak diizinkan."),
      failure("UNAUTHENTICATED", "Sesi tidak berlaku. Silakan masuk kembali."),
      failure("FORBIDDEN", "Akses Administrator diperlukan."),
    ];

    for (const authResult of rejectedCases) {
      const revalidatePath = vi.fn<(path: string) => void>();

      const operation = vi.fn<(administrator: Administrator) => Promise<Result<string>>>(async () =>
        success("mutated"),
      );

      const withAdministrator = createMasterDataActionRunner({
        requireAdministrator: async () => authResult,
        revalidatePath,
        pagePath: "/master-data/program-studi",
      });

      const result = await withAdministrator(operation);

      expect(result).toEqual(authResult);
      expect(operation).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    }
  });

  it("passes the verified administrator and revalidates only when the mutation succeeds", async () => {
    const revalidatePath = vi.fn<(path: string) => void>();

    const withAdministrator = createMasterDataActionRunner({
      requireAdministrator: async () => success(admin),
      revalidatePath,
      pagePath: "/master-data/program-studi",
    });

    const failed = await withAdministrator(async () =>
      failure("VALIDATION_ERROR", "Data tidak sah."),
    );

    expect(failed).toEqual(failure("VALIDATION_ERROR", "Data tidak sah."));
    expect(revalidatePath).not.toHaveBeenCalled();

    const succeeded = await withAdministrator(async (actor) => {
      expect(actor).toEqual(admin);

      return success({ id: "ok" });
    });

    expect(succeeded).toEqual(success({ id: "ok" }));
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/master-data/program-studi");
  });
});
