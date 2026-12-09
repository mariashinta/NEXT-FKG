import { z } from "zod";

const environmentSchema = z
  .object({
    APP_ENV: z.enum(["local", "test", "production"]).default("local"),
    APP_ORIGIN: z.string().url().optional(),
    APP_TIME_ZONE: z.string().default("Asia/Jakarta"),
    APP_PORT: z.string().regex(/^\d+$/).default("3000"),
    DATABASE_URL: z.string().url().optional(),
    DATABASE_MIGRATION_URL: z.string().url().optional(),
    DATABASE_BOOTSTRAP_URL: z.string().url().optional(),
    SUPABASE_URL: z.string().url().optional(),
    SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
    SUPABASE_AUTH_ADMIN_KEY: z.string().optional(),
    DEV_SEED_ADMIN_EMAIL: z.email().optional(),
    DEV_SEED_ADMIN_PASSWORD: z.string().min(12).optional(),
    QA_SEED_ADMIN_EMAIL: z.email().optional(),
    QA_SEED_ADMIN_PASSWORD: z.string().min(12).optional(),
    S3_ENDPOINT: z.string().url().optional(),
    S3_REGION: z.string().optional(),
    S3_FORCE_PATH_STYLE: z.enum(["true", "false"]).default("true"),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    ENABLE_RESET_API: z.enum(["true", "false"]).default("false"),
    RESET_API_TOKEN: z.string().optional(),
  })
  .superRefine((environment, context) => {
    const port = Number(environment.APP_PORT);

    if (!Number.isInteger(port) || port < 1 || port > 65_535) {
      context.addIssue({
        code: "custom",
        message: "APP_PORT must be between 1 and 65535.",
        path: ["APP_PORT"],
      });
    }
  });

const stackConfigurationSchema = z.object({
  appOrigin: z.string().url(),
  appPort: z.string().regex(/^\d+$/),
  databaseUrl: z.string().url(),
  supabaseUrl: z.string().url(),
  supabasePublishableKey: z.string().min(1),
  s3Endpoint: z.string().url(),
  s3Region: z.string().min(1),
  s3ForcePathStyle: z.boolean(),
  s3Bucket: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/),
  s3AccessKeyId: z.string().min(5),
  s3SecretAccessKey: z.string().min(8),
});

export type ApplicationEnvironment = z.infer<typeof environmentSchema>;

export type StackName = "work" | "test";

export type StackConfiguration = z.infer<typeof stackConfigurationSchema>;

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

const expectedStackPorts = {
  work: {
    app: "3000",
    database: "54322",
    supabase: "54321",
    storage: "8333",
    bucket: "arsip-fkg",
  },
  test: {
    app: "3100",
    database: "55322",
    supabase: "55321",
    storage: "8334",
    bucket: "arsip-fkg-test",
  },
} satisfies Record<StackName, Record<string, string>>;

function validateStackConfiguration(stack: StackName, configuration: StackConfiguration): void {
  const urls = [
    configuration.appOrigin,
    configuration.databaseUrl,
    configuration.supabaseUrl,
    configuration.s3Endpoint,
  ].map((value) => new URL(value));

  const expectedPorts = expectedStackPorts[stack];

  const protocols = [
    [urls[0].protocol, "http:"],
    [urls[1].protocol, "postgresql:"],
    [urls[2].protocol, "http:"],
    [urls[3].protocol, "http:"],
  ];

  const ports = [
    [urls[0].port, expectedPorts.app],
    [urls[1].port, expectedPorts.database],
    [urls[2].port, expectedPorts.supabase],
    [urls[3].port, expectedPorts.storage],
    [configuration.appPort, expectedPorts.app],
  ];

  const allLoopback = urls.every((url) => loopbackHosts.has(url.hostname));
  const validProtocols = protocols.every(([actual, expected]) => actual === expected);
  const assignedPorts = ports.every(([actual, expected]) => actual === expected);
  const rootOrigin = urls[0].pathname === "/" && urls[0].search === "" && urls[0].hash === "";

  if (!allLoopback || !validProtocols || !assignedPorts || !rootOrigin) {
    throw new Error(`The ${stack} stack must use its assigned local ports and archive bucket.`);
  }

  if (configuration.s3Bucket !== expectedPorts.bucket) {
    throw new Error(`The ${stack} stack must use its assigned local ports and archive bucket.`);
  }

  if (!configuration.s3ForcePathStyle) {
    throw new Error("S3_FORCE_PATH_STYLE must be true for local stacks.");
  }
}

function optionalPostgresUrlSchema(variableName: string) {
  return z
    .string()
    .trim()
    .transform((value) => (value.length > 0 ? value : undefined))
    .pipe(
      z
        .string()
        .url()
        .refine((value) => {
          const protocol = new URL(value).protocol;

          return protocol === "postgres:" || protocol === "postgresql:";
        }, `${variableName} must be a PostgreSQL URL.`)
        .optional(),
    );
}

const archiveReconcilerDatabaseSchema = optionalPostgresUrlSchema(
  "ARCHIVE_RECONCILER_DATABASE_URL",
);

const resetControlDatabaseSchema = optionalPostgresUrlSchema("RESET_CONTROL_DATABASE_URL");

export function readEnvironment(): ApplicationEnvironment {
  return environmentSchema.parse(process.env);
}

export function readArchiveReconcilerDatabaseUrl(): string | undefined {
  return archiveReconcilerDatabaseSchema.parse(process.env.ARCHIVE_RECONCILER_DATABASE_URL ?? "");
}

export function readResetControlDatabaseUrl(): string | undefined {
  return resetControlDatabaseSchema.parse(process.env.RESET_CONTROL_DATABASE_URL ?? "");
}

export function readStackConfiguration(stack: StackName): StackConfiguration {
  const environment = readEnvironment();
  const expectedEnvironment = stack === "work" ? "local" : "test";

  if (environment.APP_ENV !== expectedEnvironment) {
    throw new Error(`APP_ENV must be ${expectedEnvironment} for the ${stack} stack.`);
  }

  const configuration = stackConfigurationSchema.parse({
    appOrigin: environment.APP_ORIGIN,
    appPort: environment.APP_PORT,
    databaseUrl: environment.DATABASE_URL,
    supabaseUrl: environment.SUPABASE_URL,
    supabasePublishableKey: environment.SUPABASE_PUBLISHABLE_KEY,
    s3Endpoint: environment.S3_ENDPOINT,
    s3Region: environment.S3_REGION,
    s3ForcePathStyle: environment.S3_FORCE_PATH_STYLE === "true",
    s3Bucket: environment.S3_BUCKET,
    s3AccessKeyId: environment.S3_ACCESS_KEY_ID,
    s3SecretAccessKey: environment.S3_SECRET_ACCESS_KEY,
  });

  validateStackConfiguration(stack, configuration);

  return configuration;
}

export function isScaffoldEnvironment(): boolean {
  return readEnvironment().APP_ENV !== "production";
}

export { readResetEnvironment } from "./reset-env";
