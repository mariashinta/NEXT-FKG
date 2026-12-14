import type { ProgramDto } from "@/modules/master-data";

export const PROGRAM_PAGE_SIZE = 25;

export function sortPrograms(programs: ProgramDto[]): ProgramDto[] {
  return [...programs].sort(
    (left, right) => left.code.localeCompare(right.code) || left.id.localeCompare(right.id),
  );
}

export function programListHref(search: string, level: string, page: number): string {
  const params = new URLSearchParams();

  if (search.trim()) params.set("search", search.trim());

  if (level) params.set("level", level);

  if (page > 1) params.set("page", String(page));

  const query = params.toString();

  return "/master-data/program-studi" + (query ? "?" + query : "");
}
