import { fireEvent, render, screen } from "@testing-library/react";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ProgramDto } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import { ProgramStudiScreen } from "./program-studi-screen";
import type { ProgramStudiScreenActions } from "./program-studi-screen";

export function program(index: number, code = `S2-P${index}`): ProgramDto {
  const timestamp = "2026-11-22T02:00:00Z";

  return {
    id: `10000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    code,
    name: `Program Studi ${index}`,
    level: index % 2 === 0 ? "S2" : "PPDGS",
    defaultCapacity: 20 + index,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export const existingProgram: ProgramDto = {
  ...program(1, "S2-MIKG"),
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
};

export type RenderOptions = {
  initialLevel?: string;
  initialPage?: { page: number; limit: number; total: number };
  initialSearch?: string;
  loadError?: string | null;
  onUrlUpdate?: (searchParams: URLSearchParams) => void;
  searchParams?: string;
};

export function createActions(initialPrograms: ProgramDto[]): ProgramStudiScreenActions {
  const records = [...initialPrograms];
  let nextId = 10;

  return {
    async create(input) {
      if (records.some((item) => item.code === input.code)) {
        return failure("CONFLICT", "Kode program studi sudah digunakan.");
      }

      const created = { ...program(nextId++, input.code), ...input };

      records.push(created);

      return success(created);
    },
    async remove(id) {
      if (id === existingProgram.id) {
        return failure("MASTER_IN_USE", "Program studi masih digunakan dan tidak dapat dihapus.");
      }

      const index = records.findIndex((item) => item.id === id);

      if (index < 0) return failure("NOT_FOUND", "Program studi tidak ditemukan.");

      records.splice(index, 1);

      return success({ id });
    },
    async update(id, changes) {
      const index = records.findIndex((item) => item.id === id);
      const existing = records[index];

      if (!existing) return failure("NOT_FOUND", "Program studi tidak ditemukan.");

      if (records.some((item) => item.id !== id && item.code === changes.code)) {
        return failure("CONFLICT", "Kode program studi sudah digunakan.");
      }

      const updated = { ...existing, ...changes, updatedAt: "2026-11-23T02:00:00Z" };

      records[index] = updated;

      return success(updated);
    },
  };
}

export function renderScreen(
  initialPrograms: ProgramDto[] = [existingProgram],
  options: RenderOptions = {},
): ProgramStudiScreenActions {
  const actions = createActions(initialPrograms);

  render(
    <ProgramStudiScreen
      actions={actions}
      initialLevel={options.initialLevel ?? ""}
      initialPage={options.initialPage ?? { page: 1, limit: 25, total: initialPrograms.length }}
      initialPrograms={initialPrograms}
      initialSearch={options.initialSearch ?? ""}
      loadError={options.loadError}
    />,
    {
      wrapper: withNuqsTestingAdapter({
        searchParams: options.searchParams ?? "",
        onUrlUpdate: ({ searchParams }) => options.onUrlUpdate?.(searchParams),
      }),
    },
  );

  return actions;
}

export function changeField(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
