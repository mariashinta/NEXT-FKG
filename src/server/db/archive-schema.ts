import { sql } from "drizzle-orm";
import {
  char,
  check,
  index,
  integer,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { academicSchema, kelas, profiles } from "./schema";

export const jenisArsip = academicSchema.enum("jenis_arsip", ["dhk", "dhun"]);
export const operasiArsip = academicSchema.enum("operasi_arsip", ["upload", "delete"]);

export const statusOperasiArsip = academicSchema.enum("status_operasi_arsip", [
  "pending",
  "succeeded",
  "failed",
]);

export const arsipDokumen = academicSchema
  .table(
    "arsip_dokumen",
    {
      id: uuid("id").primaryKey().defaultRandom(),
      kelasId: uuid("kelas_id")
        .notNull()
        .references(() => kelas.id, { onDelete: "restrict" }),
      jenisDokumen: jenisArsip("jenis_dokumen").notNull(),
      objectKey: text("object_key").notNull(),
      fileName: varchar("file_name", { length: 255 }).notNull(),
      fileSize: integer("file_size").notNull(),
      fileType: text("file_type").notNull(),
      uploadedBy: uuid("uploaded_by").references(() => profiles.id, { onDelete: "set null" }),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique("arsip_dokumen_object_key_unique").on(table.objectKey),
      index("arsip_dokumen_history_idx").on(
        table.kelasId,
        table.jenisDokumen,
        table.createdAt,
        table.id,
      ),
      check("arsip_dokumen_object_key_not_empty", sql`length(btrim(${table.objectKey})) > 0`),
      check("arsip_dokumen_file_name_not_empty", sql`length(btrim(${table.fileName})) > 0`),
      check("arsip_dokumen_file_size_range", sql`${table.fileSize} BETWEEN 1 AND 5242880`),
      check(
        "arsip_dokumen_file_type_allowed",
        sql`${table.fileType} IN ('application/pdf', 'image/jpeg', 'image/png')`,
      ),
    ],
  )
  .enableRLS();

export const arsipOperasi = academicSchema
  .table(
    "arsip_operasi",
    {
      id: uuid("id").primaryKey(),
      kelasId: uuid("kelas_id")
        .notNull()
        .references(() => kelas.id, { onDelete: "restrict" }),
      actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
      operation: operasiArsip("operation").notNull(),
      archiveId: uuid("archive_id").notNull(),
      jenisDokumen: jenisArsip("jenis_dokumen").notNull(),
      objectKey: text("object_key").notNull(),
      filename: varchar("filename", { length: 255 }),
      contentType: text("content_type"),
      sizeBytes: integer("size_bytes"),
      contentSha256: char("content_sha256", { length: 64 }),
      state: statusOperasiArsip("state").notNull().default("pending"),
      lastErrorCode: text("last_error_code"),
      nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      index("arsip_operasi_recovery_schedule_idx").on(table.state, table.nextAttemptAt),
      index("arsip_operasi_kelas_idx").on(table.kelasId),
      uniqueIndex("arsip_operasi_one_pending_delete_per_archive_unique")
        .on(table.archiveId)
        .where(sql`${table.operation} = 'delete' AND ${table.state} = 'pending'`),
      check("arsip_operasi_object_key_not_empty", sql`length(btrim(${table.objectKey})) > 0`),
      check(
        "arsip_operasi_error_code_not_empty",
        sql`${table.lastErrorCode} IS NULL OR length(btrim(${table.lastErrorCode})) > 0`,
      ),
    ],
  )
  .enableRLS();

export const arsipRingkasanKelas = academicSchema
  .table("arsip_ringkasan_kelas", {
    kelasId: uuid("kelas_id")
      .primaryKey()
      .references(() => kelas.id, { onDelete: "restrict" }),
    lastChangedAt: timestamp("last_changed_at", { withTimezone: true }).notNull(),
  })
  .enableRLS();
