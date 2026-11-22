import { createClient } from "@supabase/supabase-js";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import { closeDatabase, getDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { profiles } from "@/server/db/schema";

const integrationEnvironment = z
  .object({
    SUPABASE_URL: z.string().url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    QA_SEED_ADMIN_EMAIL: z.email(),
    QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  })
  .parse(process.env);

describe("administrator profile RLS", () => {
  afterAll(async () => closeDatabase());

  it("reads the own profile for a verified Auth identity and blocks access without RLS context", async () => {
    const supabase = createClient(
      integrationEnvironment.SUPABASE_URL,
      integrationEnvironment.SUPABASE_PUBLISHABLE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const signIn = await supabase.auth.signInWithPassword({
      email: integrationEnvironment.QA_SEED_ADMIN_EMAIL,
      password: integrationEnvironment.QA_SEED_ADMIN_PASSWORD,
    });

    expect(signIn.error).toBeNull();
    expect(signIn.data.session).not.toBeNull();

    if (!signIn.data.session) throw new Error("QA seed did not produce an Auth session");

    const verification = await supabase.auth.getUser(signIn.data.session.access_token);

    expect(verification.error).toBeNull();
    expect(verification.data.user).not.toBeNull();

    if (!verification.data.user) throw new Error("Supabase Auth did not verify the QA user");

    const verifiedId = verification.data.user.id;

    const roleRows = await getDatabase().execute<{ role: string }>(
      sql`SELECT current_user AS role`,
    );

    expect(roleRows[0]?.role).toBe("app_runtime");

    const beforeContext = await getDatabase()
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, verifiedId));

    expect(beforeContext).toEqual([]);

    await expect(findAdministratorByVerifiedAuthUserId(verifiedId)).resolves.toEqual({
      id: verifiedId,
      fullName: "Admin Akademik",
      role: "admin",
    });

    const adminCheck = await withIdentityRlsContext(verifiedId, (transaction) =>
      transaction.execute<{ is_admin: boolean }>(
        sql`SELECT academic.is_current_administrator() AS is_admin`,
      ),
    );

    expect(adminCheck[0]?.is_admin).toBe(true);

    const nonAdminId = "00000000-0000-4000-8000-000000000099";

    await expect(findAdministratorByVerifiedAuthUserId(nonAdminId)).resolves.toBeNull();

    const nonAdminCheck = await withIdentityRlsContext(nonAdminId, (transaction) =>
      transaction.execute<{ is_admin: boolean }>(
        sql`SELECT academic.is_current_administrator() AS is_admin`,
      ),
    );

    expect(nonAdminCheck[0]?.is_admin).toBe(false);

    const afterContext = await getDatabase()
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, verifiedId));

    expect(afterContext).toEqual([]);
  }, 30_000);
});
