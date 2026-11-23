CREATE TABLE IF NOT EXISTS public.test_auth_password_attempts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  failed_attempts integer NOT NULL CHECK (failed_attempts > 0),
  window_started_at timestamptz NOT NULL
);

ALTER TABLE public.test_auth_password_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.test_auth_password_attempts FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;

CREATE OR REPLACE FUNCTION public.test_password_verification_attempt(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  attempted_user_id uuid := (event ->> 'user_id')::uuid;
  failed_attempt_count integer;
BEGIN
  IF (event ->> 'valid')::boolean THEN
    DELETE FROM public.test_auth_password_attempts
    WHERE user_id = attempted_user_id;

    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  INSERT INTO public.test_auth_password_attempts (user_id, failed_attempts, window_started_at)
  VALUES (attempted_user_id, 1, now())
  ON CONFLICT (user_id) DO UPDATE
  SET
    failed_attempts = CASE
      WHEN public.test_auth_password_attempts.window_started_at < now() - interval '5 minutes' THEN 1
      ELSE public.test_auth_password_attempts.failed_attempts + 1
    END,
    window_started_at = CASE
      WHEN public.test_auth_password_attempts.window_started_at < now() - interval '5 minutes' THEN now()
      ELSE public.test_auth_password_attempts.window_started_at
    END
  RETURNING failed_attempts INTO failed_attempt_count;

  IF failed_attempt_count > 2 THEN
    RETURN jsonb_build_object(
      'error',
      jsonb_build_object('http_code', 429, 'message', 'Too many failed password attempts.')
    );
  END IF;

  RETURN jsonb_build_object('decision', 'continue');
END;
$$;

REVOKE ALL ON FUNCTION public.test_password_verification_attempt(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.test_password_verification_attempt(jsonb) TO supabase_auth_admin;
