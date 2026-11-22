import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

export function loadDatabaseEnvironment(args = process.argv.slice(2), profile) {
  const envFileIndex = args.indexOf("--env-file");
  const explicitEnvFile = envFileIndex >= 0 ? args[envFileIndex + 1] : undefined;
  const envFile = explicitEnvFile ?? (profile === "qa" ? ".env.test.local" : ".env.local");
  const envPath = resolve(process.cwd(), envFile);

  if (!existsSync(envPath)) return;

  const values = parseEnv(readFileSync(envPath, "utf8"));

  for (const [key, value] of Object.entries(values)) {
    if (explicitEnvFile || profile === "qa") {
      process.env[key] = value;
    } else if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function getArgument(args, name) {
  const index = args.indexOf(name);

  return index >= 0 ? args[index + 1] : undefined;
}

export function databaseUrl(name) {
  const value = process.env[name];

  if (!value) throw new Error(`${name} is required`);

  const parsed = new URL(value);

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error(`${name} must be a PostgreSQL connection URL`);
  }

  return {
    value,
    parsed,
    username: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.replace(/^\//, "")),
  };
}

export function assertLocalDatabaseEnvironment() {
  const appEnvironment = process.env.APP_ENV ?? "local";

  if (appEnvironment !== "local" && appEnvironment !== "test") {
    throw new Error("Database provisioning and seeds are restricted to local or test environments");
  }
}

export function assertDatabaseRole(connection, expectedRole, variableName) {
  if (connection.username !== expectedRole) {
    throw new Error(`${variableName} must connect as ${expectedRole}`);
  }

  if (!connection.password) {
    throw new Error(`${variableName} must include a password for ${expectedRole}`);
  }
}

export function assertSameDatabaseTarget(connections) {
  const [first] = connections;
  const target = `${first.parsed.hostname}:${first.parsed.port || "5432"}${first.parsed.pathname}`;

  for (const connection of connections.slice(1)) {
    const current = `${connection.parsed.hostname}:${connection.parsed.port || "5432"}${connection.parsed.pathname}`;

    if (current !== target) {
      throw new Error("Bootstrap, runtime, and migration URLs must target the same database");
    }
  }
}
