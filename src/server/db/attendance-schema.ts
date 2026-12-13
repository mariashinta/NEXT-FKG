import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { academicSchema, dosen, kelas, profiles } from "./schema";

export const kehadiranDosenScan = academicSchema
  .table(
    "kehadiran_dosen_scan",
    {
      id: uuid("id").primaryKey().defaultRandom(),
      kelasId: uuid("kelas_id")
        .notNull()
        .references(() => kelas.id, { onDelete: "restrict" }),
      objectKey: text("object_key").notNull(),
      fileName: varchar("file_name", { length: 255 }).notNull(),
      fileSize: integer("file_size").notNull(),
      fileType: text("file_type").notNull(),
      uploadedBy: uuid("uploaded_by").references(() => profiles.id, { onDelete: "set null" }),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique("kehadiran_dosen_scan_object_key_unique").on(table.objectKey),
      index("kehadiran_dosen_scan_history_idx").on(table.kelasId, table.createdAt, table.id),
      check(
        "kehadiran_dosen_scan_object_key_not_empty",
        sql`length(btrim(${table.objectKey})) > 0`,
      ),
      check("kehadiran_dosen_scan_file_name_not_empty", sql`length(btrim(${table.fileName})) > 0`),
      check("kehadiran_dosen_scan_file_size_range", sql`${table.fileSize} BETWEEN 1 AND 5242880`),
      check(
        "kehadiran_dosen_scan_file_type_allowed",
        sql`${table.fileType} IN ('application/pdf', 'image/jpeg', 'image/png')`,
      ),
    ],
  )
  .enableRLS();

export const kehadiranDosen = academicSchema
  .table(
    "kehadiran_dosen",
    {
      kelasId: uuid("kelas_id")
        .notNull()
        .references(() => kelas.id, { onDelete: "restrict" }),
      dosenId: uuid("dosen_id")
        .notNull()
        .references(() => dosen.id, { onDelete: "restrict" }),
      jumlahHadir: integer("jumlah_hadir"),
      updatedBy: uuid("updated_by").references(() => profiles.id, { onDelete: "set null" }),
      updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      primaryKey({ columns: [table.kelasId, table.dosenId], name: "kehadiran_dosen_pkey" }),
      index("kehadiran_dosen_dosen_idx").on(table.dosenId),
      check(
        "kehadiran_dosen_jumlah_hadir_non_negative",
        sql`${table.jumlahHadir} IS NULL OR ${table.jumlahHadir} >= 0`,
      ),
    ],
  )
  .enableRLS();
