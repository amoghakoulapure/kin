-- =============================================================================
-- KIN / KIM Supabase Schema
-- Paste and run once inside your Supabase SQL Editor:
--   https://supabase.com/dashboard/project/tuoltkmcatexhnfxaujo/sql/new
-- =============================================================================

-- 1. Core service state sync table used by all KIN/KIM Node 22 microservices
CREATE TABLE IF NOT EXISTS public.kin_service_state (
  service_name TEXT PRIMARY KEY,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security and allow server / publishable-key sync during setup.
-- In production, set SUPABASE_SERVICE_ROLE_KEY in .env and remove the anon policy.
ALTER TABLE public.kin_service_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kin_service_state_sync" ON public.kin_service_state;
CREATE POLICY "kin_service_state_sync"
  ON public.kin_service_state
  FOR ALL
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON public.kin_service_state TO anon, authenticated;

-- 2. Optional relational tables for direct analytics / Supabase Dashboard browsing
CREATE TABLE IF NOT EXISTS public.kin_billing_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  item_key TEXT NOT NULL,
  item_name TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  base_amount NUMERIC(10,2) NOT NULL,
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  final_amount NUMERIC(10,2) NOT NULL,
  coupon_code TEXT,
  status TEXT NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kin_audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kin_billing_orders_user_created ON public.kin_billing_orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_kin_audit_log_created ON public.kin_audit_log (created_at DESC);

-- 3. Supabase Auth user profiles + trigger in non-exposed `private` schema
CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  display_name TEXT,
  avatar_url TEXT,
  cohort TEXT NOT NULL DEFAULT 'standard',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT profiles_username_length CHECK (username IS NULL OR char_length(username) >= 3)
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  base_username TEXT;
BEGIN
  base_username := regexp_replace(lower(coalesce(new.raw_user_meta_data->>'username', split_part(coalesce(new.email, 'user'), '@', 1))), '[^a-z0-9_]', '_', 'g');
  IF char_length(base_username) < 3 THEN
    base_username := 'kin_' || substr(replace(new.id::text, '-', ''), 1, 6);
  END IF;
  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (
    new.id,
    left(base_username, 20),
    coalesce(new.raw_user_meta_data->>'full_name', base_username),
    new.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
EXCEPTION WHEN unique_violation THEN
  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (
    new.id,
    left(base_username, 14) || '_' || substr(replace(new.id::text, '-', ''), 1, 5),
    coalesce(new.raw_user_meta_data->>'full_name', base_username),
    new.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();
