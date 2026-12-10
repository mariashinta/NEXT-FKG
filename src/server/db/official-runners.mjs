import { createClient } from "@supabase/supabase-js";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const SEED_USER_IDS = {
  dev: "10000000-0000-4000-8000-000000000001",
  qa: "10000000-0000-4000-8000-000000000002",
};

function createBoundedFetch(timeoutMs) {
  return (input, init) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;

    return fetch(input, { ...init, signal });
  };
}

async function assertMigratorConnection(client, errorMessage) {
  const [connection] = await client`SELECT current_user AS role`;

  if (connection?.role !== "app_migrator") {
    throw new Error(errorMessage);
  }
}

export async function applyOfficialMigrations({
  connectionString,
  migrationsFolder,
  resetSchema = false,
  statementTimeoutMs = 30_000,
}) {
  if (!connectionString) {
    throw new Error("DATABASE_MIGRATION_URL is required");
  }

  const client = postgres(connectionString, {
    max: 1,
    connect_timeout: 5,
    connection: { statement_timeout: statementTimeoutMs },
  });

  try {
    await assertMigratorConnection(
      client,
      "Migrations must run with the dedicated app_migrator role",
    );

    if (resetSchema) {
      await client`DROP SCHEMA IF EXISTS academic CASCADE`;
      await client`CREATE SCHEMA academic`;
    } else {
      await client`CREATE SCHEMA IF NOT EXISTS academic`;
    }

    await migrate(drizzle(client), { migrationsFolder, migrationsSchema: "academic" });
  } finally {
    await client.end({ timeout: 5 });
  }
}

async function findUserByEmail(auth, email) {
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await auth.auth.admin.listUsers({ page, perPage: 1000 });

    if (error) throw error;

    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);

    if (user) return user;

    if (data.users.length < 1000) return null;
  }

  throw new Error("Could not find the seed user within the first 10,000 Auth accounts");
}

async function findExistingSeedUser(auth, email, seedUserId, profile) {
  const existingByEmail = await findUserByEmail(auth, email);

  if (existingByEmail) {
    if (existingByEmail.id !== seedUserId) {
      throw new Error(
        `The ${profile} seed email already belongs to a different Auth user ID; use a fresh synthetic email`,
      );
    }

    return existingByEmail;
  }

  const { data, error } = await auth.auth.admin.getUserById(seedUserId);

  if (!error && data.user) {
    return data.user;
  }

  return null;
}

function validateSeedInput({ profile, email, password, supabaseUrl, supabaseAuthAdminKey }) {
  if (profile !== "dev" && profile !== "qa") {
    throw new Error("Choose a seed profile with --profile dev or --profile qa");
  }

  const normalizedEmail = email?.trim().toLowerCase();

  if (!supabaseUrl) throw new Error("SUPABASE_URL is required");

  if (!supabaseAuthAdminKey) {
    throw new Error("SUPABASE_AUTH_ADMIN_KEY is required for local provisioning");
  }

  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error(`The ${profile} seed email must be a valid email address`);
  }

  if (!password || password.length < 12) {
    throw new Error(`The ${profile} seed password must be at least 12 characters`);
  }

  return {
    normalizedEmail,
    seedUserId: SEED_USER_IDS[profile],
  };
}

export async function applyOfficialSeed({
  profile,
  connectionString,
  supabaseUrl,
  supabaseAuthAdminKey,
  email,
  password,
  requestTimeoutMs = 10_000,
}) {
  if (!connectionString) {
    throw new Error("DATABASE_MIGRATION_URL is required");
  }

  const { normalizedEmail, seedUserId } = validateSeedInput({
    profile,
    email,
    password,
    supabaseUrl,
    supabaseAuthAdminKey,
  });

  const auth = createClient(supabaseUrl, supabaseAuthAdminKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: createBoundedFetch(requestTimeoutMs) },
  });

  const client = postgres(connectionString, {
    max: 1,
    connect_timeout: 5,
    connection: { statement_timeout: requestTimeoutMs },
  });

  try {
    await assertMigratorConnection(
      client,
      "Profile seeds must use the dedicated app_migrator role",
    );

    const existingUser = await findExistingSeedUser(auth, normalizedEmail, seedUserId, profile);
    let authUserId;

    if (existingUser) {
      const { data, error } = await auth.auth.admin.updateUserById(existingUser.id, {
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: "Admin Akademik" },
      });

      if (error) throw error;

      authUserId = data.user.id;
    } else {
      const { data, error } = await auth.auth.admin.createUser({
        id: seedUserId,
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: "Admin Akademik" },
      });

      if (error) throw error;

      if (!data.user) throw new Error("Supabase Auth did not return the created seed user");

      authUserId = data.user.id;
    }

    await client`
      INSERT INTO academic.profiles (id, full_name, role)
      VALUES (${authUserId}, 'Admin Akademik', 'admin')
      ON CONFLICT (id) DO UPDATE
        SET full_name = EXCLUDED.full_name,
            role = EXCLUDED.role,
            updated_at = now()
    `;

    return { email: normalizedEmail, userId: authUserId };
  } finally {
    await client.end({ timeout: 5 });
  }
}
