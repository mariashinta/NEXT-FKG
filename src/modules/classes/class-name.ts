import type { ProgramDto } from "@/modules/master-data";

export function makeClassName(
  program: Pick<ProgramDto, "code" | "level">,
  cohortYear: number,
): string {
  const levelPrefix = `${program.level}-`;

  const hasLevelPrefix =
    program.code.length > levelPrefix.length &&
    program.code.slice(0, levelPrefix.length).toUpperCase() === levelPrefix.toUpperCase();

  const programCode = hasLevelPrefix ? program.code.slice(levelPrefix.length) : program.code;

  return `${program.level} - ${programCode} - ${cohortYear}`;
}
