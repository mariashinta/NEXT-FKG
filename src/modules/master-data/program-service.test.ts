import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { ProgramRepositoryError } from "./program-repository";
import type { ProgramRepository } from "./program-repository";
import { PostgresProgramRepository } from "./postgres-program-repository";
import { createProgramService } from "./program-service";
import { programInputSchema } from "./schemas";
import type { ProgramInput } from "./schemas";

const service = createProgramService(new PostgresProgramRepository());

function createFailingService(cause: Error) {
  async function fail(): Promise<never> {
    throw cause;
  }

  const repository: ProgramRepository = {
    list: fail,
    findListPage: fail,
    get: fail,
    create: fail,
    update: fail,
    remove: fail,
  };

  return createProgramService(repository);
}

describe("Program Studi validation", () => {
  const invalidInputs: { label: string; input: ProgramInput; field: string }[] = [
    {
      label: "empty code",
      input: { code: " ", name: "Program Uji", level: "S2", defaultCapacity: 10 },
      field: "code",
    },
    {
      label: "empty name",
      input: { code: "PU", name: " ", level: "S2", defaultCapacity: 10 },
      field: "name",
    },
    {
      label: "non-positive capacity",
      input: { code: "PU", name: "Program Uji", level: "S2", defaultCapacity: 0 },
      field: "defaultCapacity",
    },
  ];

  it.each(invalidInputs)(
    "AC-MD-001.03 rejects $label and identifies its field",
    async ({ input, field }) => {
      const result = await service.create(scaffoldAdministrator, input);

      expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });

      if (result.ok) return;

      expect(result.error.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ field })]),
      );
    },
  );

  it.each([
    {
      operation: "create",
      result: (failingService: ReturnType<typeof createFailingService>) =>
        failingService.create(scaffoldAdministrator, {
          code: "PU",
          name: "Program Uji",
          level: "S2",
          defaultCapacity: 2_147_483_648,
        }),
    },
    {
      operation: "update",
      result: (failingService: ReturnType<typeof createFailingService>) =>
        failingService.update(scaffoldAdministrator, "68cc047d-0864-4207-a41b-1674139a1fac", {
          defaultCapacity: 2_147_483_648,
        }),
    },
  ])("AC-MD-001.03 rejects oversized capacity on $operation", async ({ result }) => {
    const failingService = createFailingService(new Error("repository should not be called"));
    const response = await result(failingService);

    expect(response).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "defaultCapacity" })]),
      },
    });
  });

  it("AC-MD-001.03 identifies an unsupported level", () => {
    const result = programInputSchema.safeParse({
      code: "PU",
      name: "Program Uji",
      level: "D4",
      defaultCapacity: 10,
    });

    expect(result).toMatchObject({
      success: false,
      error: { issues: expect.arrayContaining([expect.objectContaining({ path: ["level"] })]) },
    });
  });

  it("rejects an empty update patch with a field issue", async () => {
    const result = await service.update(
      scaffoldAdministrator,
      "68cc047d-0864-4207-a41b-1674139a1fac",
      {},
    );

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });

    if (result.ok) return;

    expect(result.error.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "changes" })]),
    );
  });

  it("rejects out-of-range list pagination", async () => {
    const result = await service.list(scaffoldAdministrator, { page: 0, limit: 101 });

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });

    if (result.ok) return;

    expect(result.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "page" }),
        expect.objectContaining({ field: "limit" }),
      ]),
    );
  });

  it.each([
    { code: "NOT_FOUND", message: "Program studi tidak ditemukan." },
    { code: "CONFLICT", message: "Kode program studi sudah digunakan." },
    {
      code: "MASTER_IN_USE",
      message: "Program studi masih digunakan dan tidak dapat dihapus.",
    },
    {
      code: "INTERNAL_ERROR",
      message: "Data program studi belum dapat diproses. Coba lagi.",
    },
  ] as const)("maps repository $code to a safe response", async ({ code, message }) => {
    const failingService = createFailingService(new ProgramRepositoryError(code));

    const result = await failingService.get(
      scaffoldAdministrator,
      "68cc047d-0864-4207-a41b-1674139a1fac",
    );

    expect(result).toMatchObject({ ok: false, error: { code, message } });
  });

  it("does not expose unexpected repository failure details", async () => {
    const failingService = createFailingService(new Error("database password leaked"));

    const result = await failingService.get(
      scaffoldAdministrator,
      "68cc047d-0864-4207-a41b-1674139a1fac",
    );

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Data program studi belum dapat diproses. Coba lagi.",
      },
    });
    expect(JSON.stringify(result)).not.toContain("database password leaked");
  });
});

describe("Program Studi list rank", () => {
  it("finds a page through one rank lookup without listing program DTOs", async () => {
    const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
    const lookups: { actorId: string; programId: string; pageSize: number }[] = [];

    let listCalls = 0;

    const repository: ProgramRepository = {
      async list() {
        listCalls += 1;

        throw new Error("A page lookup must not load program DTOs.");
      },

      async findListPage(actorId, id, pageSize) {
        lookups.push({ actorId, programId: id, pageSize });

        return 9;
      },
      async get() {
        throw new Error("The rank lookup does not need a program DTO.");
      },
      async create() {
        throw new Error("The rank lookup does not create a program.");
      },
      async update() {
        throw new Error("The rank lookup does not update a program.");
      },
      async remove() {
        throw new Error("The rank lookup does not remove a program.");
      },
    };

    const result = await createProgramService(repository).findListPage(
      scaffoldAdministrator,
      programId,
    );

    expect(result).toEqual({ ok: true, data: 9 });
    expect(lookups).toEqual([{ actorId: scaffoldAdministrator.id, programId, pageSize: 25 }]);
    expect(listCalls).toBe(0);
  });
});
