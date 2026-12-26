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
