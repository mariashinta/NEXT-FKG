import { z } from "zod";

const environmentSchema = z.object({
  APP_ENV: z.enum(["local", "test", "production"]).default("local"),
  APP_ORIGIN: z.string().url().optional(),
  APP_TIME_ZONE: z.string().default("Asia/Jakarta"),
  APP_PORT: z.string().regex(/^\d+$/).default("3000"),
  DATABASE_URL: z.string().url().optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.enum(["true", "false"]).default("true"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  ENABLE_RESET_API: z.enum(["true", "false"]).default("false"),
  RESET_API_TOKEN: z.string().optional(),
});

export type ApplicationEnvironment = z.infer<typeof environmentSchema>;

export function readEnvironment(): ApplicationEnvironment {
  return environmentSchema.parse(process.env);
}

export function isScaffoldEnvironment(): boolean {
  return readEnvironment().APP_ENV !== "production";
}
