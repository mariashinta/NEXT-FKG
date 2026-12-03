import type { UUID } from "./types";

export function isCourseInProgram(programId: UUID, courseProgramId: UUID): boolean {
  return programId === courseProgramId;
}
