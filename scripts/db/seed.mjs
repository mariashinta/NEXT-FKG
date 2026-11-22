import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import {
  assertDatabaseRole,
  assertLocalDatabaseEnvironment,
  databaseUrl,
  getArgument,
  loadDatabaseEnvironment,
} from "./environment.mjs";

const args = process.argv.slice(2);
const profile = getArgument(args, "--profile");

if (profile !== "dev" && profile !== "qa") {
  throw new Error("Choose a seed profile with --profile dev or --profile qa");
}

loadDatabaseEnvironment(args, profile);

assertLocalDatabaseEnvironment();

const expectedEnvironment = profile === "dev" ? "local" : "test";

if ((process.env.APP_ENV ?? "local") !== expectedEnvironment) {
  throw new Error(`The ${profile} seed requires APP_ENV=${expectedEnvironment}`);
}

const migration = databaseUrl("DATABASE_MIGRATION_URL");

assertDatabaseRole(migration, "app_migrator", "DATABASE_MIGRATION_URL");

const supabaseUrl = process.env.SUPABASE_URL;
const authAdminKey = process.env.SUPABASE_AUTH_ADMIN_KEY;
const emailVariable = profile === "dev" ? "DEV_SEED_ADMIN_EMAIL" : "QA_SEED_ADMIN_EMAIL";
const passwordVariable = profile === "dev" ? "DEV_SEED_ADMIN_PASSWORD" : "QA_SEED_ADMIN_PASSWORD";

const seedUserId =
  profile === "dev"
    ? "10000000-0000-4000-8000-000000000001"
    : "10000000-0000-4000-8000-000000000002";

const email = process.env[emailVariable]?.trim().toLowerCase();
const password = process.env[passwordVariable];

if (!supabaseUrl) throw new Error("SUPABASE_URL is required");

if (!authAdminKey) throw new Error("SUPABASE_AUTH_ADMIN_KEY is required for local provisioning");

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error(`${emailVariable} must be a valid email address`);
}

if (!password || password.length < 12) {
  throw new Error(`${passwordVariable} must be at least 12 characters`);
}

const auth = createClient(supabaseUrl, authAdminKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const client = postgres(migration.value, { max: 1 });

async function findUserByEmail() {
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await auth.auth.admin.listUsers({ page, perPage: 1000 });

    if (error) throw error;

    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);

    if (user) return user;

    if (data.users.length < 1000) return null;
  }

  throw new Error("Could not find the seed user within the first 10,000 Auth accounts");
}

try {
  const [connection] = await client`SELECT current_user AS role`;

  if (connection.role !== "app_migrator") {
    throw new Error("Profile seeds must use the dedicated app_migrator role");
  }

  const existingUser = await findUserByEmail();
  let authUserId;

  if (existingUser) {
    if (existingUser.id !== seedUserId) {
      throw new Error(
        `The ${profile} seed email already belongs to a different Auth user ID; use a fresh synthetic email`,
      );
    }

    const { data, error } = await auth.auth.admin.updateUserById(existingUser.id, {
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Admin Akademik" },
    });

    if (error) throw error;
    authUserId = data.user.id;
  } else {
    const { data, error } = await auth.auth.admin.createUser({
      id: seedUserId,
      email,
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

  console.log(`Seeded the ${profile} Administrator profile for ${email}.`);
} finally {
  await client.end({ timeout: 5 });
}
