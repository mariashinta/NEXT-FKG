export const MAX_IMPORT_SIZE_BYTES = 5_242_880;

import { z } from "zod";

export const importReportSchema = z.object({
  inserted: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  issues: z.array(
    z.object({
      row: z.number().int().positive(),
      field: z.string().min(1),
      message: z.string().min(1),
    }),
  ),
});

export const importPreviewRowSchema = z.object({
  row: z.number().int().positive(),
  identifier: z.string(),
  name: z.string(),
  department: z.string().nullable(),
  outcome: z.enum(["valid", "skipped", "failed"]),
  reason: z.string().nullable(),
});

export const importPreviewSchema = z.object({
  valid: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  invalid: z.number().int().nonnegative(),
  rows: z.array(importPreviewRowSchema),
});
