import { sql } from "drizzle-orm";
import { check, pgSchema, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

const authSchema = pgSchema("auth");
const academicSchema = pgSchema("academic");

export const authUsers = authSchema.table("users", {
  id: uuid("id").primaryKey(),
});

export const profiles = academicSchema
  .table(
    "profiles",
    {
      id: uuid("id")
        .primaryKey()
        .references(() => authUsers.id, { onDelete: "cascade" }),
      fullName: varchar("full_name", { length: 255 }).notNull(),
      role: text("role").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [check("profiles_role_admin_check", sql`${table.role} = 'admin'`)],
  )
  .enableRLS();
