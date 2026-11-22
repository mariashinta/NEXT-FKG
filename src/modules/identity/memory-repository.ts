import { administratorSchema } from "./schemas";
import type { Administrator, IdentityRepository } from "./types";

export const scaffoldAdministrator = administratorSchema.parse({
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
});

export class MemoryIdentityRepository implements IdentityRepository {
  findAdministrator(email: string): Administrator | null {
    return email === "admin@example.test" ? scaffoldAdministrator : null;
  }

  clearSession(): null {
    return null;
  }
}
