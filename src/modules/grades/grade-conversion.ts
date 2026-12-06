import type { LetterGrade } from "./types";

export const gradeBands: readonly (readonly [number, LetterGrade])[] = [
  [85, "A"],
  [75, "B+"],
  [65, "B"],
  [55, "C+"],
  [45, "C"],
  [35, "D"],
  [0, "E"],
];

export function convertNumericGrade(value: number | null | undefined): LetterGrade | null {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    return null;
  }

  return gradeBands.find(([threshold]) => value >= threshold)?.[1] ?? null;
}
