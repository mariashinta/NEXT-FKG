export function applyOfficialMigrations(options: {
  connectionString: string;
  migrationsFolder: string;
  resetSchema?: boolean;
  statementTimeoutMs?: number;
}): Promise<void>;

export function applyOfficialSeed(options: {
  profile: "dev" | "qa";
  connectionString: string;
  supabaseUrl: string;
  supabaseAuthAdminKey: string;
  email: string | undefined;
  password: string | undefined;
  requestTimeoutMs?: number;
}): Promise<{ email: string; userId: string }>;
