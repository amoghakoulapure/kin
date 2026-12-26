# KIN / KIM Monetization, Payments, Auth & Notebook Architecture

## 1. Environment Variables (`.env.example`)
- `INTERNAL_SECRET`, `TOKEN_SECRET`: 32+ char secrets for service-to-service auth and revocable session tokens.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`: Server-side Razorpay Checkout credentials (never expose `RAZORPAY_KEY_SECRET` to the browser). When omitted locally, `billing` operates in deterministic sandbox mode.
- `RAZORPAY_WEBHOOK_SECRET`: HMAC-SHA256 secret used to verify `x-razorpay-signature` on `POST /api/billing/webhook/razorpay`.
- `ADMIN_USERS`: Comma-separated usernames granted Admin Panel access (the first registered workspace account is also marked admin).
- `GOOGLE_CLIENT_ID`: Optional Google OAuth Client ID for server-side ID token verification.
- `DATABASE_URL`: Optional PostgreSQL connection string for schema-per-service persistence (`kin_auth`, `kin_billing`, `kin_projects`, etc.).

## 2. PostgreSQL Reference Schema

```sql
CREATE SCHEMA IF NOT EXISTS kin_billing;

CREATE TABLE kin_billing.catalog_items (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('agent','feature','bundle')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'Sparkles',
  badge TEXT NOT NULL DEFAULT 'PRO',
  price_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
  billing_mode TEXT NOT NULL CHECK (billing_mode IN ('one_time','subscription')),
  interval_days INT,
  unlocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kin_billing.coupons (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('percent','flat','trial','free100')),
  value NUMERIC(10,2) NOT NULL DEFAULT 0,
  trial_days INT NOT NULL DEFAULT 0,
  global_limit INT NOT NULL DEFAULT 0,
  per_user_limit INT NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ,
  eligible_items JSONB NOT NULL DEFAULT '["*"]'::jsonb,
  paused BOOLEAN NOT NULL DEFAULT FALSE,
  redemptions INT NOT NULL DEFAULT 0
);

CREATE TABLE kin_billing.orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  item_key TEXT NOT NULL REFERENCES kin_billing.catalog_items(key),
  currency TEXT NOT NULL DEFAULT 'INR',
  base_amount NUMERIC(10,2) NOT NULL,
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  final_amount NUMERIC(10,2) NOT NULL,
  coupon_code TEXT REFERENCES kin_billing.coupons(code),
  status TEXT NOT NULL CHECK (status IN ('pending','paid','failed','refunded','disputed')),
  razorpay_order_id TEXT UNIQUE,
  razorpay_payment_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kin_billing.entitlements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  source TEXT NOT NULL,
  order_id TEXT REFERENCES kin_billing.orders(id),
  expires_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK (status IN ('active','revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kin_billing.admin_grants (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('user','cohort')),
  target_value TEXT NOT NULL,
  item_key TEXT NOT NULL,
  note TEXT,
  expires_at TIMESTAMPTZ,
  granted_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE kin_billing.webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  order_id TEXT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kin_billing.audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

## 3. Core API Contracts

### Auth & Security (`services/auth.js`)
- `GET /api/auth/available?username=` — Live username availability check.
- `POST /api/auth/register` — Claims unique username, issues scoped `kin_key_...` Auth Key, optional backup password & email.
- `POST /api/auth/login` — Authenticates with `{ username, authKey }` or `{ username, password }`.
- `POST /api/auth/google` — Signs in or links Google account.
- `POST /api/auth/recover-key` — Emergency recovery via Email + Backup Password; rotates Auth Key and revokes prior sessions.
- `POST /api/auth/key/rotate` — Rotates active Auth Key while signed in.

### Billing, Razorpay, Coupons & Admin (`services/billing.js`)
- `GET /api/billing/public/config` — Live branding (`appName`, `tagline`, `currency`, `paywallCopy`) and visible catalog.
- `GET /api/billing/me` — Active entitlements, unlocked catalog state, and payment receipts.
- `POST /api/billing/coupons/validate` — Server-side coupon validation and payable calculation.
- `POST /api/billing/checkout/order` — Creates Razorpay order server-side, or bypasses Razorpay cleanly when coupon reduces payable total to `0`.
- `POST /api/billing/checkout/verify` — Verifies Razorpay checkout signature (`orderId|paymentId`) and grants entitlement idempotently.
- `POST /api/billing/webhook/razorpay` — Verifies `x-razorpay-signature` over raw payload; idempotent by `x-razorpay-event-id`; handles `payment.captured`, `subscription.charged`, `payment.failed`, `refund.created`, and `payment.dispute.created`.
- `GET /api/billing/admin/overview`, `POST/DELETE /api/billing/admin/grants`, `POST/PATCH /api/billing/admin/catalog`, `POST/PATCH /api/billing/admin/coupons`, `PATCH /api/billing/admin/config`, `GET /api/billing/admin/audit` — Admin-only customization & override endpoints.

### Collaborative Projects & Client Portal (`services/projects.js`)
- `GET/POST /api/projects/` — List or create collaborative Project Notebooks (auto-generates `PRJ-XXXX-XXXX` Client Access ID).
- `POST/PATCH /api/projects/:pid/tasks` — Create/update tasks across List, Board, Gantt, and Calendar views.
- `POST /api/projects/:pid/invites`, `GET /api/projects/invites/inbox`, `POST /api/projects/invites/:iid/respond` — Username invites & Requests Inbox.
- `PATCH /api/projects/:pid/members/:uid` — Granular role assignment (`Project Manager`, `Full-Stack Dev`, `Frontend Dev`, `Backend Dev`, `UI/UX Designer`, `QA`, or custom).
- `GET /api/projects/client/:accessId` & `POST /api/projects/client/:accessId/requests` — Public view-only Client Portal (strips `internalOnly` tasks/notes server-side) and Client Feature Request Pad.
