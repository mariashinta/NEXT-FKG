import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const sourceRoot = path.resolve(import.meta.dirname, "..", "..");
const sourcePrefix = sourceRoot + path.sep;

const staticImportPattern =
  /\b(?:import|export)\s+(?!type\b)[^"'();]*?\bfrom\s*["']([^"']+)["']|\bimport\s+["']([^"']+)["']/g;

function isFile(filePath: string): boolean {
  return existsSync(filePath) && statSync(filePath).isFile();
}

function resolveModule(fromFile: string, specifier: string): string | null {
  if (specifier === "exceljs") return specifier;

  let base: string;

  if (specifier.startsWith("@/")) {
    base = path.resolve(sourceRoot, specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(fromFile), specifier);
  } else {
    return null;
  }

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];

  return candidates.find((candidate) => isFile(candidate)) ?? null;
}

function staticModuleSpecifiers(filePath: string): string[] {
  const source = readFileSync(filePath, "utf8");
  const specifiers: string[] = [];

  for (const match of source.matchAll(staticImportPattern)) {
    const specifier = match[1] ?? match[2];

    if (specifier) specifiers.push(specifier);
  }

  return specifiers;
}

function staticallyImportsModule(entryPath: string, target: string): boolean {
  const pending = [entryPath];
  const visited = new Set<string>();

  while (pending.length > 0) {
    const current = pending.pop();

    if (!current || visited.has(current)) continue;

    visited.add(current);

    for (const specifier of staticModuleSpecifiers(current)) {
      const resolved = resolveModule(current, specifier);

      if (resolved === target) return true;

      if (resolved?.startsWith(sourcePrefix)) pending.push(resolved);
    }
  }

  return false;
}

describe("master data module barrel", () => {
  it("does not statically import exceljs through the route-facing barrel", () => {
    const barrelPath = path.resolve(import.meta.dirname, "index.ts");
    const memoryRepositoryPath = path.resolve(import.meta.dirname, "memory-repository.ts");

    expect(staticallyImportsModule(barrelPath, "exceljs")).toBe(false);
    expect(staticallyImportsModule(memoryRepositoryPath, "exceljs")).toBe(true);
  });
});
