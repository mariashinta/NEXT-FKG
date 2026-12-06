import { z } from "zod";
import type { LetterGrade } from "./types";

export const letterGradeSchema = z.enum(["A", "B+", "B", "C+", "C", "D", "E"]);

export const LETTER_GRADE_OPTIONS: readonly LetterGrade[] = letterGradeSchema.options;

export const numericGradeInputSchema = z
  .number({ error: "Nilai angka harus berupa angka." })
  .min(0, { error: "Nilai angka minimal 0." })
  .max(100, { error: "Nilai angka maksimal 100." })
  .refine(
    (value) =>
      !value.toString().includes("e") && (value.toString().split(".")[1]?.length ?? 0) <= 2,
    { error: "Nilai angka maksimal dua angka desimal." },
  );

const DECIMAL_TEXT_PATTERN = /^-?(\d+(\.\d+)?|\.\d+)$/;

export type NumericGradeParseResult = { ok: true; value: number } | { ok: false; message: string };

export type LetterGradeParseResult =
  | { ok: true; value: LetterGrade }
  | { ok: false; message: string };

/** Parse and validate a numeric grade text string according to BR-005 and §5.2 bounds. */
export function parseNumericGradeText(raw: string): NumericGradeParseResult {
  const trimmed = raw.trim();

  if (trimmed === "") {
    return { ok: false, message: "Nilai angka wajib diisi." };
  }

  if (!DECIMAL_TEXT_PATTERN.test(trimmed)) {
    return { ok: false, message: "Nilai angka harus berupa angka." };
  }

  const decimalPart = trimmed.split(".")[1];

  if (decimalPart && decimalPart.length > 2) {
    return { ok: false, message: "Nilai angka maksimal dua angka desimal." };
  }

  const numericValue = Number(trimmed);
  const parsed = numericGradeInputSchema.safeParse(numericValue);

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Nilai angka harus antara 0 dan 100.",
    };
  }

  return { ok: true, value: parsed.data };
}

/** Validate a letter grade choice against the allowed BR-005 scale. */
export function validateLetterGradeText(raw: string): LetterGradeParseResult {
  const parsed = letterGradeSchema.safeParse(raw);

  if (!parsed.success) {
    return { ok: false, message: "Pilih nilai huruf A, B+, B, C+, C, D, atau E." };
  }

  return { ok: true, value: parsed.data };
}
