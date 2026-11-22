import "server-only";
import { eq } from "drizzle-orm";
import { administratorSchema } from "./schemas";
import type { Administrator } from "./types";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { profiles } from "@/server/db/schema";

/** The ID must come from a Supabase Auth getUser() verification on the server. */
export async function findAdministratorByVerifiedAuthUserId(
  authUserId: string,
): Promise<Administrator | null> {
  const profile = await withIdentityRlsContext(authUserId, async (transaction) => {
    const [row] = await transaction
      .select({ id: profiles.id, fullName: profiles.fullName, role: profiles.role })
      .from(profiles)
      .where(eq(profiles.id, authUserId))
      .limit(1);

    return row ?? null;
  });

  return profile ? administratorSchema.parse(profile) : null;
}
