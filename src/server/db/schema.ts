import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  numeric,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const authSchema = pgSchema("auth");
export const academicSchema = pgSchema("academic");

function baseColumns() {
  return {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  };
}

export const jenjangProdi = academicSchema.enum("jenjang_prodi", ["PPDGS", "S2", "S3"]);
export const semesterTipe = academicSchema.enum("semester_tipe", ["Ganjil", "Genap"]);

export const statusMahasiswa = academicSchema.enum("status_mahasiswa", [
  "aktif",
  "cuti",
  "lulus",
  "mengundurkan_diri",
]);

export const peranDosenKelas = academicSchema.enum("peran_dosen_kelas", ["pjmk", "pengampu"]);
export const metodeNilai = academicSchema.enum("metode_nilai", ["angka", "huruf"]);
export const nilaiHuruf = academicSchema.enum("nilai_huruf", ["A", "B+", "B", "C+", "C", "D", "E"]);

export const statusNilai = academicSchema.enum("status_nilai", [
  "belum_input",
  "sementara",
  "final",
]);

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

export const programStudi = academicSchema
  .table(
    "program_studi",
    {
      ...baseColumns(),
      kode: varchar("kode", { length: 50 }).notNull(),
      nama: varchar("nama", { length: 255 }).notNull(),
      jenjang: jenjangProdi("jenjang").notNull(),
      kapasitasDefault: integer("kapasitas_default").notNull(),
    },
    (table) => [
      unique("program_studi_kode_unique").on(table.kode),
      check("program_studi_kode_not_empty", sql`length(btrim(${table.kode})) > 0`),
      check("program_studi_nama_not_empty", sql`length(btrim(${table.nama})) > 0`),
      check("program_studi_kapasitas_positive", sql`${table.kapasitasDefault} > 0`),
    ],
  )
  .enableRLS();

export const tahunAjaran = academicSchema
  .table(
    "tahun_ajaran",
    {
      ...baseColumns(),
      tahunMulai: integer("tahun_mulai").notNull(),
      tahunSelesai: integer("tahun_selesai").notNull(),
      semester: semesterTipe("semester").notNull(),
      isActive: boolean("is_active").notNull().default(false),
    },
    (table) => [
      unique("tahun_ajaran_periode_semester_unique").on(
        table.tahunMulai,
        table.tahunSelesai,
        table.semester,
      ),
      check(
        "tahun_ajaran_selesai_setahun_setelah_mulai",
        sql`${table.tahunSelesai} = ${table.tahunMulai} + 1`,
      ),
    ],
  )
  .enableRLS();

export const mataKuliah = academicSchema
  .table(
    "mata_kuliah",
    {
      ...baseColumns(),
      kode: varchar("kode", { length: 50 }).notNull(),
      nama: varchar("nama", { length: 255 }).notNull(),
      programStudiId: uuid("program_studi_id")
        .notNull()
        .references(() => programStudi.id, { onDelete: "restrict" }),
    },
    (table) => [
      unique("mata_kuliah_kode_unique").on(table.kode),
      index("mata_kuliah_program_studi_idx").on(table.programStudiId),
      check("mata_kuliah_kode_not_empty", sql`length(btrim(${table.kode})) > 0`),
      check("mata_kuliah_nama_not_empty", sql`length(btrim(${table.nama})) > 0`),
    ],
  )
  .enableRLS();

export const mahasiswa = academicSchema
  .table(
    "mahasiswa",
    {
      ...baseColumns(),
      nim: varchar("nim", { length: 20 }).notNull(),
      nama: varchar("nama", { length: 255 }).notNull(),
      angkatan: integer("angkatan").notNull(),
      programStudiId: uuid("program_studi_id")
        .notNull()
        .references(() => programStudi.id, { onDelete: "restrict" }),
      status: statusMahasiswa("status").notNull().default("aktif"),
      email: varchar("email", { length: 255 }),
      noTelepon: varchar("no_telepon", { length: 25 }),
    },
    (table) => [
      unique("mahasiswa_nim_unique").on(table.nim),
      index("mahasiswa_program_studi_angkatan_idx").on(table.programStudiId, table.angkatan),
      check("mahasiswa_nim_format", sql`${table.nim} ~ '^[[:alnum:]]{8,20}$'`),
      check("mahasiswa_nama_not_empty", sql`length(btrim(${table.nama})) > 0`),
    ],
  )
  .enableRLS();

export const dosen = academicSchema
  .table(
    "dosen",
    {
      ...baseColumns(),
      nip: varchar("nip", { length: 30 }).notNull(),
      nama: varchar("nama", { length: 255 }).notNull(),
      departemen: varchar("departemen", { length: 255 }).notNull(),
      isActive: boolean("is_active").notNull().default(true),
    },
    (table) => [
      unique("dosen_nip_unique").on(table.nip),
      index("dosen_departemen_idx").on(table.departemen),
      check("dosen_nip_format", sql`${table.nip} ~ '^[[:alnum:]]{8,30}$'`),
      check("dosen_nama_not_empty", sql`length(btrim(${table.nama})) > 0`),
      check("dosen_departemen_not_empty", sql`length(btrim(${table.departemen})) > 0`),
    ],
  )
  .enableRLS();

export const kelas = academicSchema
  .table(
    "kelas",
    {
      ...baseColumns(),
      mataKuliahId: uuid("mata_kuliah_id")
        .notNull()
        .references(() => mataKuliah.id, { onDelete: "restrict" }),
      tahunAjaranId: uuid("tahun_ajaran_id")
        .notNull()
        .references(() => tahunAjaran.id, { onDelete: "restrict" }),
      programStudiId: uuid("program_studi_id")
        .notNull()
        .references(() => programStudi.id, { onDelete: "restrict" }),
      tahunAngkatan: integer("tahun_angkatan").notNull(),
      namaKelas: varchar("nama_kelas", { length: 100 }).notNull(),
      rosterVersion: integer("roster_version").notNull().default(0),
    },
    (table) => [
      index("kelas_tahun_ajaran_idx").on(table.tahunAjaranId),
      index("kelas_program_studi_idx").on(table.programStudiId),
      check("kelas_tahun_angkatan_four_digits", sql`${table.tahunAngkatan} BETWEEN 1000 AND 9999`),
      check("kelas_nama_not_empty", sql`length(btrim(${table.namaKelas})) > 0`),
      check("kelas_roster_version_non_negative", sql`${table.rosterVersion} >= 0`),
    ],
  )
  .enableRLS();

export const kelasMahasiswa = academicSchema
  .table(
    "kelas_mahasiswa",
    {
      ...baseColumns(),
      kelasId: uuid("kelas_id")
        .notNull()
        .references(() => kelas.id, { onDelete: "restrict" }),
      mahasiswaId: uuid("mahasiswa_id")
        .notNull()
        .references(() => mahasiswa.id, { onDelete: "restrict" }),
      isActive: boolean("is_active").notNull().default(true),
    },
    (table) => [
      unique("kelas_mahasiswa_kelas_mahasiswa_unique").on(table.kelasId, table.mahasiswaId),
      index("kelas_mahasiswa_mahasiswa_idx").on(table.mahasiswaId),
    ],
  )
  .enableRLS();

export const kelasDosen = academicSchema
  .table(
    "kelas_dosen",
    {
      ...baseColumns(),
      kelasId: uuid("kelas_id")
        .notNull()
        .references(() => kelas.id, { onDelete: "restrict" }),
      dosenId: uuid("dosen_id")
        .notNull()
        .references(() => dosen.id, { onDelete: "restrict" }),
      peran: peranDosenKelas("peran").notNull(),
    },
    (table) => [
      unique("kelas_dosen_kelas_dosen_peran_unique").on(table.kelasId, table.dosenId, table.peran),
      uniqueIndex("kelas_dosen_one_pjmk_per_class_unique")
        .on(table.kelasId)
        .where(sql`${table.peran} = 'pjmk'`),
      index("kelas_dosen_dosen_idx").on(table.dosenId),
    ],
  )
  .enableRLS();

export const nilai = academicSchema
  .table(
    "nilai",
    {
      kelasId: uuid("kelas_id").notNull(),
      mahasiswaId: uuid("mahasiswa_id").notNull(),
      metodeInput: metodeNilai("metode_input").notNull(),
      nilaiAngka: numeric("nilai_angka", { precision: 5, scale: 2 }),
      nilaiHuruf: nilaiHuruf("nilai_huruf").notNull(),
      inputBy: uuid("input_by").references(() => profiles.id, { onDelete: "set null" }),
      revision: integer("revision").notNull().default(1),
    },
    (table) => [
      primaryKey({ columns: [table.kelasId, table.mahasiswaId], name: "nilai_pkey" }),
      foreignKey({
        columns: [table.kelasId, table.mahasiswaId],
        foreignColumns: [kelasMahasiswa.kelasId, kelasMahasiswa.mahasiswaId],
        name: "nilai_kelas_mahasiswa_fk",
      }).onDelete("restrict"),
      check("nilai_nilai_angka_range", sql`${table.nilaiAngka} BETWEEN 0 AND 100`),
      check(
        "nilai_metode_nilai_angka_consistent",
        sql`(${table.metodeInput} = 'angka' AND ${table.nilaiAngka} IS NOT NULL) OR (${table.metodeInput} = 'huruf' AND ${table.nilaiAngka} IS NULL)`,
      ),
      check(
        "nilai_angka_huruf_consistent",
        sql`${table.metodeInput} <> 'angka' OR ${table.nilaiHuruf} = (CASE WHEN ${table.nilaiAngka} >= 85 THEN 'A' WHEN ${table.nilaiAngka} >= 75 THEN 'B+' WHEN ${table.nilaiAngka} >= 65 THEN 'B' WHEN ${table.nilaiAngka} >= 55 THEN 'C+' WHEN ${table.nilaiAngka} >= 45 THEN 'C' WHEN ${table.nilaiAngka} >= 35 THEN 'D' ELSE 'E' END)::academic.nilai_huruf`,
      ),
      check("nilai_revision_positive", sql`${table.revision} > 0`),
    ],
  )
  .enableRLS();

export const nilaiStatus = academicSchema
  .table(
    "nilai_status",
    {
      kelasId: uuid("kelas_id").notNull(),
      mahasiswaId: uuid("mahasiswa_id").notNull(),
      status: statusNilai("status").notNull().default("belum_input"),
      updatedBy: uuid("updated_by").references(() => profiles.id, { onDelete: "set null" }),
      updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      primaryKey({ columns: [table.kelasId, table.mahasiswaId], name: "nilai_status_pkey" }),
      foreignKey({
        columns: [table.kelasId, table.mahasiswaId],
        foreignColumns: [kelasMahasiswa.kelasId, kelasMahasiswa.mahasiswaId],
        name: "nilai_status_kelas_mahasiswa_fk",
      }).onDelete("restrict"),
    ],
  )
  .enableRLS();
