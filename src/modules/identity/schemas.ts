import { z } from "zod";

export const administratorSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string().min(1),
  role: z.literal("admin"),
});

export const signInCredentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});
