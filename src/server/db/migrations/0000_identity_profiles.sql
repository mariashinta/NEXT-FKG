CREATE SCHEMA IF NOT EXISTS academic;
--> statement-breakpoint
CREATE TABLE academic.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name varchar(255) NOT NULL,
  role text NOT NULL CONSTRAINT profiles_role_admin_check CHECK (role = 'admin'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION academic.current_actor_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION academic.is_current_administrator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, academic
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM academic.profiles AS profile
    WHERE profile.id = academic.current_actor_id()
      AND profile.role = 'admin'
  );
$$;
--> statement-breakpoint
REVOKE ALL ON SCHEMA academic FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON TABLE academic.profiles FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION academic.current_actor_id() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION academic.is_current_administrator() FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON SCHEMA academic TO app_runtime;
--> statement-breakpoint
GRANT SELECT ON TABLE academic.profiles TO app_runtime;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION academic.current_actor_id() TO app_runtime;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION academic.current_actor_id() TO app_migrator;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION academic.is_current_administrator() TO app_runtime;
--> statement-breakpoint
ALTER TABLE academic.profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY profiles_read_own_administrator
  ON academic.profiles
  FOR SELECT
  TO app_runtime
  USING (id = academic.current_actor_id());
