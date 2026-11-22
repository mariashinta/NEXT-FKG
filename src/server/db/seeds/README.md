# Seed

`bun run db:seed -- --profile dev` menyediakan akun Administrator sintetis pada stack lokal. `bun run db:seed -- --profile qa` memakai `.env.test.local` dan hanya berjalan saat `APP_ENV=test`. Kedua profil membuat atau memperbarui akun melalui Supabase Auth Admin API lalu upsert profilnya dengan role `app_migrator`.
