import type { ResetRuntimeEnvironment } from "@/modules/system-operations";
import { readEnvironment, readResetControlDatabaseUrl } from "./env";

function optionalTrimmedValue(value: string | undefined): string | undefined {
  if (!value) return undefined;

  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : undefined;
}

export function readResetEnvironment(): ResetRuntimeEnvironment {
  const environment = readEnvironment();
  let resetControlDatabaseUrl: string | undefined;

  try {
    resetControlDatabaseUrl = readResetControlDatabaseUrl();
  } catch {
    resetControlDatabaseUrl = undefined;
  }

  return {
    appEnv: environment.APP_ENV,
    enableResetApi: environment.ENABLE_RESET_API === "true",
    appOrigin: environment.APP_ORIGIN,
    appPort: environment.APP_PORT,
    databaseUrl: environment.DATABASE_URL,
    databaseMigrationUrl: environment.DATABASE_MIGRATION_URL,
    resetControlDatabaseUrl,
    supabaseUrl: environment.SUPABASE_URL,
    supabasePublishableKey: optionalTrimmedValue(environment.SUPABASE_PUBLISHABLE_KEY),
    supabaseAuthAdminKey: optionalTrimmedValue(environment.SUPABASE_AUTH_ADMIN_KEY),
    devSeedAdminEmail: optionalTrimmedValue(environment.DEV_SEED_ADMIN_EMAIL),
    devSeedAdminPassword: optionalTrimmedValue(environment.DEV_SEED_ADMIN_PASSWORD),
    qaSeedAdminEmail: optionalTrimmedValue(environment.QA_SEED_ADMIN_EMAIL),
    qaSeedAdminPassword: optionalTrimmedValue(environment.QA_SEED_ADMIN_PASSWORD),
    s3Endpoint: environment.S3_ENDPOINT,
    s3Region: optionalTrimmedValue(environment.S3_REGION),
    s3ForcePathStyle: environment.S3_FORCE_PATH_STYLE,
    s3Bucket: optionalTrimmedValue(environment.S3_BUCKET),
    s3AccessKeyId: optionalTrimmedValue(environment.S3_ACCESS_KEY_ID),
    s3SecretAccessKey: optionalTrimmedValue(environment.S3_SECRET_ACCESS_KEY),
    resetS3AccessKeyId: optionalTrimmedValue(process.env.RESET_S3_ACCESS_KEY_ID),
    resetS3SecretAccessKey: optionalTrimmedValue(process.env.RESET_S3_SECRET_ACCESS_KEY),
    resetApiToken: optionalTrimmedValue(environment.RESET_API_TOKEN),
    resetStackId: optionalTrimmedValue(process.env.RESET_STACK_ID),
  };
}
