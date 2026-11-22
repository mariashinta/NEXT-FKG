import { afterEach, describe, expect, it } from "vitest";
import { readStackConfiguration } from "./env";

const stackEnvironments = {
  work: {
    APP_ENV: "local",
    APP_ORIGIN: "http://127.0.0.1:3000",
    APP_PORT: "3000",
    DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    SUPABASE_URL: "http://127.0.0.1:54321",
    SUPABASE_PUBLISHABLE_KEY: "local-placeholder",
    S3_ENDPOINT: "http://127.0.0.1:8333",
    S3_REGION: "us-east-1",
    S3_BUCKET: "arsip-fkg",
    S3_ACCESS_KEY_ID: "nextfkg-work",
    S3_SECRET_ACCESS_KEY: "local-only-work-secret",
  },
  test: {
    APP_ENV: "test",
    APP_ORIGIN: "http://127.0.0.1:3100",
    APP_PORT: "3100",
    DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:55322/postgres",
    SUPABASE_URL: "http://127.0.0.1:55321",
    SUPABASE_PUBLISHABLE_KEY: "local-placeholder",
    S3_ENDPOINT: "http://127.0.0.1:8334",
    S3_REGION: "us-east-1",
    S3_BUCKET: "arsip-fkg-test",
    S3_ACCESS_KEY_ID: "nextfkg-test",
    S3_SECRET_ACCESS_KEY: "local-only-test-secret",
  },
} satisfies Record<string, Record<string, string>>;

const environmentNames = new Set(
  Object.values(stackEnvironments).flatMap((environment) => Object.keys(environment)),
);

const originalEnvironment = new Map([...environmentNames].map((name) => [name, process.env[name]]));

afterEach(() => {
  for (const [name, value] of originalEnvironment) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
});

describe("local stack configuration", () => {
  it.each([
    ["work", stackEnvironments.work],
    ["test", stackEnvironments.test],
  ] as const)("rejects path-style S3 disabled for the %s stack", (stack, environment) => {
    Object.assign(process.env, { ...environment, S3_FORCE_PATH_STYLE: "false" });

    expect(() => readStackConfiguration(stack)).toThrow("S3_FORCE_PATH_STYLE must be true");
  });
});
