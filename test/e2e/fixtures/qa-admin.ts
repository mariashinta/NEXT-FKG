import { createClient, type Session } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import { z } from "zod";

const localAuthEnvironmentSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  QA_SEED_ADMIN_EMAIL: z.email(),
  QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  DATABASE_URL: z.string().url(),
});

export function qaAdminEnvironment() {
  return localAuthEnvironmentSchema.parse(process.env);
}

function sessionCookie(session: Session) {
  return {
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: process.env.APP_ORIGIN,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  };
}

export async function signInAsQaAdmin(page: Page): Promise<Session> {
  const config = qaAdminEnvironment();

  const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const signIn = await supabase.auth.signInWithPassword({
    email: config.QA_SEED_ADMIN_EMAIL,
    password: config.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) throw new Error("QA Administrator sign-in did not return a session.");
  await page.context().addCookies([sessionCookie(signIn.data.session)]);

  return signIn.data.session;
}
