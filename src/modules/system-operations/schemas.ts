import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "unavailable"]),
  dependencies: z.object({
    postgres: z.enum(["ok", "unavailable"]),
    supabaseAuth: z.enum(["ok", "unavailable"]),
    seaweedfs: z.enum(["ok", "unavailable"]),
  }),
  reason: z.literal("maintenance").optional(),
});

export const resetRequestSchema = z.strictObject({ seed: z.enum(["dev", "qa"]) });
