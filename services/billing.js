'use strict';
// Monetization, Razorpay Payments, Coupon Engine, Entitlements & Admin Customization Service (Port 4010)
const crypto = require('crypto');
const { service, store, id, fail, call, text, need, getSupabaseConfig, getSupabaseAuthConfig } = require('../lib/common');

const DEFAULT_CATALOG = {
  pro_suite: {
    key: 'pro_suite',
    kind: 'bundle',
    name: 'All-Access Studio Pro',
    description: 'Unlock every paid agent, hosted small models, Gantt AI Pipeline Summary, Client Portal, and custom HMAC plugins.',
    icon: 'Crown',
    badge: 'BEST VALUE',
    priceInr: 999,
    billingMode: 'subscription',
    intervalDays: 30,
    unlocks: ['*'],
    visible: true,
    active: true,
  },
  agent_architect: {
    key: 'agent_architect',
    kind: 'agent',
    name: 'Architect AI Agent',
    description: 'System design reviewer, API contract checker, and sprint dependency planner inside any channel.',
    icon: 'Cpu',
    badge: 'PAID AGENT',
    priceInr: 299,
    billingMode: 'one_time',
    intervalDays: null,
    unlocks: ['agent_architect'],
    visible: true,
    active: true,
  },
  agent_qa_auditor: {
    key: 'agent_qa_auditor',
    kind: 'agent',
    name: 'QA Sprint Auditor Agent',
    description: 'Automated test checklist generator and regression tracker for sprint releases.',
    icon: 'ShieldCheck',
    badge: 'PAID AGENT',
    priceInr: 199,
    billingMode: 'one_time',
    intervalDays: null,
    unlocks: ['agent_qa_auditor'],
    visible: true,
    active: true,
  },
  feature_small_model: {
    key: 'feature_small_model',
    kind: 'feature',
    name: 'Small Models (MODEL_URL)',
    description: 'Connect Ollama or any OpenAI-compatible model endpoint to your group agents.',
    icon: 'Sparkles',
    badge: 'PRO FEATURE',
    priceInr: 399,
    billingMode: 'subscription',
    intervalDays: 30,
    unlocks: ['feature_small_model'],
    visible: true,
    active: true,
  },
  feature_gantt_ai: {
    key: 'feature_gantt_ai',
    kind: 'feature',
    name: 'Gantt AI Pipeline Summary',
    description: 'Unlock automated schedule risk detection and next-step summaries on Gantt timelines.',
    icon: 'BarChart3',
    badge: 'PRO FEATURE',
    priceInr: 249,
    billingMode: 'one_time',
    intervalDays: null,
    unlocks: ['feature_gantt_ai'],
    visible: true,
    active: true,
  },
  feature_client_portal: {
    key: 'feature_client_portal',
    kind: 'feature',
    name: 'Client Guest Portal Pro',
    description: 'Unlimited passcode-protected client portals, direct call rooms, and priority feedback pads.',
    icon: 'Briefcase',
    badge: 'AGENCY',
    priceInr: 499,
    billingMode: 'subscription',
    intervalDays: 30,
    unlocks: ['feature_client_portal'],
    visible: true,
    active: true,
  },
  feature_custom_plugins: {
    key: 'feature_custom_plugins',
    kind: 'feature',
    name: 'Custom HMAC Slash Plugins',
    description: 'Connect private external webhook tools with signed x-kin-signature payloads.',
    icon: 'Plug',
    badge: 'DEVELOPER',
    priceInr: 299,
    billingMode: 'one_time',
    intervalDays: null,
    unlocks: ['feature_custom_plugins'],
    visible: true,
    active: true,
  },
};

const DEFAULT_COUPONS = {
  WELCOME20: {
    code: 'WELCOME20',
    type: 'percent',
    value: 20,
    trialDays: 0,
    globalLimit: 500,
    perUserLimit: 1,
    expiresAt: Date.now() + 365 * 864e5,
    eligibleItems: ['*'],
    paused: false,
    redemptions: 0,
    byUser: {},
  },
  FLAT100: {
    code: 'FLAT100',
    type: 'flat',
    value: 100,
    trialDays: 0,
    globalLimit: 200,
    perUserLimit: 1,
    expiresAt: Date.now() + 365 * 864e5,
    eligibleItems: ['*'],
    paused: false,
    redemptions: 0,
    byUser: {},
  },
  TRIAL7: {
    code: 'TRIAL7',
    type: 'trial',
    value: 100,
    trialDays: 7,
    globalLimit: 250,
    perUserLimit: 1,
    expiresAt: Date.now() + 365 * 864e5,
    eligibleItems: ['*'],
    paused: false,
    redemptions: 0,
    byUser: {},
  },
  FREE100: {
    code: 'FREE100',
    type: 'free100',
    value: 100,
    trialDays: 0,
    globalLimit: 100,
    perUserLimit: 1,
    expiresAt: Date.now() + 365 * 864e5,
    eligibleItems: ['*'],
    paused: false,
    redemptions: 0,
    byUser: {},
  },
};

const DEFAULT_CONFIG = {
  appName: 'KIN',
  tagline: 'Tactile Project Management, Sprint Plan, Agents & Client Portals',
  currency: 'INR',
  supportEmail: 'support@kin.local',
  paywallTitle: 'Unlock Paid Agents & Studio Pro Features',
  paywallCopy: 'Pay securely via Razorpay (UPI, Cards, NetBanking) or apply a promo code for instant unlock.',
};

const CURRENCY_RATES = { INR: 1, USD: 0.012, EUR: 0.011 };
const CURRENCY_SYMBOLS = { INR: '₹', USD: '$', EUR: '€' };

const db = store('billing', {
  config: DEFAULT_CONFIG,
  catalog: DEFAULT_CATALOG,
  coupons: DEFAULT_COUPONS,
  entitlements: {}, // id -> { id, userId, itemKey, source, orderId?, grantId?, expiresAt?, status, at }
  grants: {}, // id -> { id, targetType: 'user'|'cohort', targetValue, itemKey, note, expiresAt?, grantedBy, at, revokedAt? }
  orders: {}, // orderId -> { id, userId, userName, itemKey, itemName, billingMode, currency, baseAmount, discountAmount, finalAmount, couponCode, status, razorpayOrderId, razorpayPaymentId?, at, updatedAt }
  processedEvents: {}, // eventId -> { event, at }
  auditLog: [], // { id, actor, action, target, details, at }
});

db.data.config ||= structuredClone(DEFAULT_CONFIG);
db.data.catalog ||= structuredClone(DEFAULT_CATALOG);
db.data.coupons ||= structuredClone(DEFAULT_COUPONS);
db.data.entitlements ||= {};
db.data.grants ||= {};
db.data.orders ||= {};
db.data.processedEvents ||= {};
db.data.auditLog ||= [];

const RZP_MODE_ENV = (process.env.RAZORPAY_MODE || '').toLowerCase();
const RZP_KEY_ID = process.env.RAZORPAY_KEY_ID || '';
const RZP_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
const RZP_IS_LIVE = RZP_MODE_ENV !== 'trial' && !!RZP_KEY_ID && !!RZP_KEY_SECRET;
const RZP_WEBHOOK_SECRET = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

const signTrialOrder = (orderId, rzpOrderId) =>
  crypto.createHmac('sha256', need('TOKEN_SECRET')).update(`trial:${orderId}:${rzpOrderId}`).digest('hex');

const emitBillingUser = (userId, reason) => {
  if (!userId) return;
  call('chat', '/internal/emit', { method: 'POST', body: { userIds: [userId], event: { type: 'billing-updated', reason } } }).catch(() => {});
};
const broadcastBilling = reason => {
  call('chat', '/internal/broadcast', { method: 'POST', body: { event: { type: 'billing-updated', reason } } }).catch(() => {});
};

function audit(actor, action, target, details = {}) {
  db.data.auditLog.unshift({
    id: id(),
    actor: actor?.name || 'system',
    actorId: actor?.id || null,
    action,
    target,
    details,
    at: Date.now(),
  });
  db.data.auditLog = db.data.auditLog.slice(0, 500);
}

function requireAdmin(user) {
  if (!user || !user.isAdmin) fail(403, 'Admin privileges required');
}

function convertPrice(priceInr, currency) {
  const cur = CURRENCY_RATES[currency] ? currency : 'INR';
  const raw = priceInr * CURRENCY_RATES[cur];
  return cur === 'INR' ? Math.round(raw) : Math.max(1, Math.round(raw * 100) / 100);
}

function validateCoupon(codeRaw, itemKey, userId, baseAmount, currency = 'INR') {
  if (!codeRaw) return null;
  const code = String(codeRaw).trim().toUpperCase();
  const c = Object.hasOwn(db.data.coupons, code) ? db.data.coupons[code] : null;
  if (!c) fail(404, 'Coupon code not found');
  if (c.paused) fail(400, 'This coupon is currently paused');
  if (c.expiresAt && c.expiresAt <= Date.now()) fail(400, 'This coupon has expired');
  if (c.globalLimit > 0 && c.redemptions >= c.globalLimit) fail(400, 'Coupon global redemption limit reached');
  const userUses = c.byUser?.[userId] || 0;
  if (c.perUserLimit > 0 && userUses >= c.perUserLimit) fail(400, 'You have already used this coupon');
  const eligible = c.eligibleItems || ['*'];
  if (!eligible.includes('*') && !eligible.includes(itemKey)) fail(400, 'Coupon does not apply to this item');

  let discount = 0;
  if (c.type === 'free100' || c.type === 'trial') discount = baseAmount;
  else if (c.type === 'percent') discount = Math.round((baseAmount * Math.min(100, Math.max(0, c.value))) / 100 * 100) / 100;
  else if (c.type === 'flat') discount = Math.min(baseAmount, convertPrice(Math.max(0, c.value), currency));

  const finalAmount = Math.max(0, Math.round((baseAmount - discount) * 100) / 100);
  return {
    coupon: c,
    code: c.code,
    type: c.type,
    trialDays: c.trialDays || 0,
    discountAmount: discount,
    finalAmount,
    bypassRazorpay: finalAmount === 0,
  };
}

function consumeCoupon(coupon, userId) {
  coupon.redemptions = (coupon.redemptions || 0) + 1;
  coupon.byUser ||= {};
  coupon.byUser[userId] = (coupon.byUser[userId] || 0) + 1;
}

function grantEntitlement({ userId, itemKey, source, orderId = null, grantId = null, expiresAt = null }) {
  // Idempotent by orderId + itemKey if orderId supplied
  if (orderId) {
    const existing = Object.values(db.data.entitlements).find(e => e.orderId === orderId && e.itemKey === itemKey && e.status === 'active');
    if (existing) return existing;
  }
  const ent = {
    id: id(),
    userId,
    itemKey,
    source,
    orderId,
    grantId,
    expiresAt,
    status: 'active',
    at: Date.now(),
  };
  db.data.entitlements[ent.id] = ent;
  return ent;
}

function activeEntitlementsFor(userId, userName, cohort = 'standard') {
  const now = Date.now();
  const list = [];
  for (const e of Object.values(db.data.entitlements)) {
    if (e.userId === userId && e.status === 'active' && (!e.expiresAt || e.expiresAt > now)) {
      list.push(e);
    }
  }
  for (const g of Object.values(db.data.grants)) {
    if (g.revokedAt) continue;
    if (g.expiresAt && g.expiresAt <= now) continue;
    const matchUser = g.targetType === 'user' && (g.targetValue === userId || g.targetValue === userName);
    const matchCohort = g.targetType === 'cohort' && g.targetValue === cohort;
    if (matchUser || matchCohort) {
      list.push({
        id: 'grant_' + g.id,
        userId,
        itemKey: g.itemKey,
        source: 'admin_override',
        grantId: g.id,
        expiresAt: g.expiresAt || null,
        status: 'active',
        note: g.note,
        at: g.at,
      });
    }
  }
  return list;
}

function checkAccess(userId, userName, cohort, itemKey) {
  const ents = activeEntitlementsFor(userId, userName, cohort);
  const direct = ents.find(e => {
    if (e.itemKey === '*' || e.itemKey === itemKey) return true;
    const cat = db.data.catalog[e.itemKey];
    return cat?.unlocks?.includes('*') || cat?.unlocks?.includes(itemKey);
  });
  if (direct) {
    return { allowed: true, source: direct.source, expiresAt: direct.expiresAt || null, entitlementId: direct.id };
  }
  const item = db.data.catalog[itemKey];
  if (!item || !item.active || item.priceInr <= 0) {
    return { allowed: true, source: 'free', expiresAt: null };
  }
  return { allowed: false, source: null, priceInr: item.priceInr, itemName: item.name };
}

async function createRazorpayOrderApi(amountMinor, currency, receiptId, notes) {
  if (!RZP_IS_LIVE) {
    // Trial / Sandbox Razorpay mode until live keys are enabled
    return {
      id: 'order_rzp_trial_' + crypto.randomBytes(6).toString('hex'),
      amount: amountMinor,
      currency,
      receipt: receiptId,
      mode: 'sandbox',
    };
  }
  const authHeader = 'Basic ' + Buffer.from(`${RZP_KEY_ID}:${RZP_KEY_SECRET}`).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: authHeader },
    body: JSON.stringify({ amount: amountMinor, currency, receipt: receiptId, notes }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) fail(502, data.error?.description || 'Razorpay order creation failed');
  return { ...data, mode: 'live' };
}

service('billing', [
  // Public branding/catalog config (used on landing & paywalls without requiring auth)
  ['GET', '/public/config', () => {
    const cur = db.data.config.currency || 'INR';
    const supaAuth = getSupabaseAuthConfig();
    const supaDb = getSupabaseConfig();
    return {
      config: db.data.config,
      currencySymbol: CURRENCY_SYMBOLS[cur] || '₹',
      razorpayKeyId: RZP_IS_LIVE ? RZP_KEY_ID : 'rzp_trial_sandbox',
      razorpayMode: RZP_IS_LIVE ? 'live' : 'sandbox',
      supabase: {
        configured: !!supaAuth,
        dbSyncEnabled: !!supaDb,
        synced: db.status?.supabaseSynced || false,
        url: supaAuth ? supaAuth.baseUrl : null,
        // Only expose safe public publishable key to browser (NEVER expose SUPABASE_SERVICE_ROLE_KEY)
        publishableKey: (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim() || null,
        error: db.status?.lastError || null,
      },
      catalog: Object.values(db.data.catalog)
        .filter(c => c.visible && c.active)
        .map(c => ({ ...c, displayPrice: convertPrice(c.priceInr, cur), currency: cur })),
    };
  }],

  // Signed-in user's billing summary: active entitlements, catalog with unlock state, receipts
  ['GET', '/me', ({ user }) => {
    const cur = db.data.config.currency || 'INR';
    const ents = activeEntitlementsFor(user.id, user.name, user.cohort || 'standard');
    const unlockedKeys = new Set();
    for (const e of ents) {
      unlockedKeys.add(e.itemKey);
      const cat = db.data.catalog[e.itemKey];
      if (cat?.unlocks) cat.unlocks.forEach(k => unlockedKeys.add(k));
    }
    const allUnlocked = unlockedKeys.has('*');
    const catalog = Object.values(db.data.catalog)
      .filter(c => c.visible && c.active)
      .map(c => ({
        ...c,
        displayPrice: convertPrice(c.priceInr, cur),
        currency: cur,
        unlocked: allUnlocked || unlockedKeys.has(c.key) || c.priceInr <= 0,
      }));
    const receipts = Object.values(db.data.orders)
      .filter(o => o.userId === user.id)
      .sort((a, b) => b.at - a.at);
    return {
      config: db.data.config,
      currencySymbol: CURRENCY_SYMBOLS[cur] || '₹',
      razorpayKeyId: RZP_IS_LIVE ? RZP_KEY_ID : 'rzp_trial_sandbox',
      razorpayMode: RZP_IS_LIVE ? 'live' : 'sandbox',
      entitlements: ents,
      allUnlocked,
      catalog,
      receipts,
    };
  }],

  // Server-side coupon preview & discount calculation
  ['POST', '/coupons/validate', ({ user, body }) => {
    const itemKey = text(body.itemKey, 60, 'Item key');
    const item = Object.hasOwn(db.data.catalog, itemKey) ? db.data.catalog[itemKey] : null;
    if (!item || !item.active) fail(404, 'Catalog item not found');
    const cur = CURRENCY_RATES[body.currency] ? body.currency : (db.data.config.currency || 'INR');
    const baseAmount = convertPrice(item.priceInr, cur);
    const res = validateCoupon(body.code, itemKey, user.id, baseAmount, cur);
    return {
      valid: true,
      code: res.code,
      type: res.type,
      trialDays: res.trialDays,
      currency: cur,
      baseAmount,
      discountAmount: res.discountAmount,
      finalAmount: res.finalAmount,
      bypassRazorpay: res.bypassRazorpay,
    };
  }],

  // Create Razorpay order (or bypass Razorpay cleanly when coupon reduces total to 0)
  ['POST', '/checkout/order', async ({ user, body }) => {
    const itemKey = text(body.itemKey, 60, 'Item key');
    const item = Object.hasOwn(db.data.catalog, itemKey) ? db.data.catalog[itemKey] : null;
    if (!item || !item.active) fail(404, 'Catalog item not found');
    const cur = CURRENCY_RATES[body.currency] ? body.currency : (db.data.config.currency || 'INR');
    const baseAmount = convertPrice(item.priceInr, cur);

    let couponRes = null;
    if (body.couponCode && String(body.couponCode).trim()) {
      couponRes = validateCoupon(body.couponCode, itemKey, user.id, baseAmount, cur);
    }

    const discountAmount = couponRes ? couponRes.discountAmount : 0;
    const finalAmount = couponRes ? couponRes.finalAmount : baseAmount;
    const orderId = 'ord_' + id();

    // Cleanly bypass Razorpay if total is 0 (100%-off or free trial coupon)
    if (finalAmount === 0) {
      if (couponRes) consumeCoupon(couponRes.coupon, user.id);
      const expiresAt =
        couponRes?.type === 'trial' && couponRes.trialDays > 0
          ? Date.now() + couponRes.trialDays * 864e5
          : item.billingMode === 'subscription' && item.intervalDays
            ? Date.now() + item.intervalDays * 864e5
            : null;
      const order = {
        id: orderId,
        userId: user.id,
        userName: user.name,
        itemKey: item.key,
        itemName: item.name,
        billingMode: item.billingMode,
        currency: cur,
        baseAmount,
        discountAmount,
        finalAmount: 0,
        couponCode: couponRes?.code || null,
        status: 'paid',
        razorpayOrderId: null,
        razorpayPaymentId: 'coupon_bypass_' + id(),
        at: Date.now(),
        updatedAt: Date.now(),
      };
      db.data.orders[order.id] = order;
      const ent = grantEntitlement({
        userId: user.id,
        itemKey: item.key,
        source: couponRes?.type === 'trial' ? 'trial_coupon' : 'coupon_100',
        orderId: order.id,
        expiresAt,
      });
      db.save();
      return { unlockedImmediately: true, order, entitlement: ent };
    }

    const amountMinor = Math.round(finalAmount * 100);
    const rzpOrder = await createRazorpayOrderApi(amountMinor, cur, orderId, {
      kinOrderId: orderId,
      userId: user.id,
      itemKey: item.key,
      couponCode: couponRes?.code || '',
    });

    const order = {
      id: orderId,
      userId: user.id,
      userName: user.name,
      itemKey: item.key,
      itemName: item.name,
      billingMode: item.billingMode,
      currency: cur,
      baseAmount,
      discountAmount,
      finalAmount,
      couponCode: couponRes?.code || null,
      status: 'pending',
      razorpayOrderId: rzpOrder.id,
      razorpayPaymentId: null,
      at: Date.now(),
      updatedAt: Date.now(),
    };
    db.data.orders[order.id] = order;
    db.save();

    return {
      unlockedImmediately: false,
      order,
      razorpay: {
        keyId: RZP_IS_LIVE ? RZP_KEY_ID : 'rzp_trial_sandbox',
        orderId: rzpOrder.id,
        amount: amountMinor,
        currency: cur,
        mode: rzpOrder.mode,
        trialToken: RZP_IS_LIVE ? undefined : signTrialOrder(order.id, rzpOrder.id),
        name: db.data.config.appName,
        description: item.name,
      },
    };
  }],

  // Client checkout verification callback (verifies Razorpay payment signature server-side)
  ['POST', '/checkout/verify', ({ user, body }) => {
    const order = Object.values(db.data.orders).find(
      o => o.userId === user.id && (o.id === body.orderId || o.razorpayOrderId === body.razorpay_order_id)
    );
    if (!order) fail(404, 'Order not found');
    if (order.status === 'paid') return { ok: true, order, duplicate: true };

    const rzpOrderId = String(body.razorpay_order_id || order.razorpayOrderId || '');
    const rzpPaymentId = String(body.razorpay_payment_id || 'pay_test_' + id());
    const givenSig = String(body.razorpay_signature || '');

    if (RZP_IS_LIVE) {
      const expected = crypto.createHmac('sha256', RZP_KEY_SECRET).update(`${rzpOrderId}|${rzpPaymentId}`).digest('hex');
      if (givenSig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(givenSig), Buffer.from(expected))) {
        fail(400, 'Invalid Razorpay payment signature');
      }
    } else {
      const expectedTrial = signTrialOrder(order.id, order.razorpayOrderId);
      const givenTrial = String(body.trialToken || '');
      if (!givenTrial || givenTrial.length !== expectedTrial.length || !crypto.timingSafeEqual(Buffer.from(givenTrial), Buffer.from(expectedTrial))) {
        fail(400, 'Invalid sandbox checkout verification token');
      }
    }

    order.status = 'paid';
    order.razorpayPaymentId = rzpPaymentId;
    order.updatedAt = Date.now();
    if (order.couponCode && Object.hasOwn(db.data.coupons, order.couponCode)) {
      consumeCoupon(db.data.coupons[order.couponCode], user.id);
    }
    const item = Object.hasOwn(db.data.catalog, order.itemKey) ? db.data.catalog[order.itemKey] : null;
    const expiresAt = item?.billingMode === 'subscription' && item.intervalDays
      ? Date.now() + item.intervalDays * 864e5
      : null;
    const ent = grantEntitlement({ userId: user.id, itemKey: order.itemKey, source: 'razorpay', orderId: order.id, expiresAt });
    db.save();
    emitBillingUser(user.id, 'checkout');
    return { ok: true, order, entitlement: ent };
  }],

  // Razorpay Webhook: strictly verifies x-razorpay-signature over raw body, idempotent event deduplication, handles capture/fail/refund/chargeback
  ['POST', '/webhook/razorpay', ({ req, body, rawBody }) => {
    if (!RZP_WEBHOOK_SECRET || RZP_WEBHOOK_SECRET.length < 16) {
      fail(503, 'Razorpay webhook secret is not configured on the server');
    }
    const givenSig = String(req.headers['x-razorpay-signature'] || '');
    const expectedSig = crypto.createHmac('sha256', RZP_WEBHOOK_SECRET).update(rawBody).digest('hex');
    if (!givenSig || givenSig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(givenSig), Buffer.from(expectedSig))) {
      fail(401, 'Invalid Razorpay webhook signature');
    }

    const eventId = String(req.headers['x-razorpay-event-id'] || body.id || crypto.createHash('sha256').update(rawBody).digest('hex'));
    if (Object.hasOwn(db.data.processedEvents, eventId)) {
      return { ok: true, duplicate: true, eventId };
    }

    const event = String(body.event || '');
    const paymentEntity = body.payload?.payment?.entity || body.payload?.refund?.entity || {};
    const rzpOrderId = paymentEntity.order_id || body.payload?.order?.entity?.id || body.orderId;
    const rzpPaymentId = paymentEntity.payment_id || paymentEntity.id || null;
    const order = Object.values(db.data.orders).find(o => o.razorpayOrderId === rzpOrderId || o.id === rzpOrderId || (rzpPaymentId && o.razorpayPaymentId === rzpPaymentId));

    if (order) {
      if (event === 'payment.captured' || event === 'subscription.charged') {
        if (order.status !== 'paid') {
          order.status = 'paid';
          order.razorpayPaymentId = rzpPaymentId || order.razorpayPaymentId;
          order.updatedAt = Date.now();
          if (order.couponCode && db.data.coupons[order.couponCode]) {
            consumeCoupon(db.data.coupons[order.couponCode], order.userId);
          }
          const item = db.data.catalog[order.itemKey];
          const expiresAt = item?.billingMode === 'subscription' && item.intervalDays
            ? Date.now() + item.intervalDays * 864e5
            : null;
          grantEntitlement({ userId: order.userId, itemKey: order.itemKey, source: 'razorpay_webhook', orderId: order.id, expiresAt });
        }
      } else if (event === 'payment.failed') {
        order.status = 'failed';
        order.updatedAt = Date.now();
      } else if (event === 'refund.created' || event === 'payment.dispute.created') {
        order.status = event === 'refund.created' ? 'refunded' : 'disputed';
        order.updatedAt = Date.now();
        for (const e of Object.values(db.data.entitlements)) {
          if (e.orderId === order.id) {
            e.status = 'revoked';
            e.revokedAt = Date.now();
          }
        }
        audit({ name: 'razorpay_webhook' }, event, order.id, { userId: order.userId, itemKey: order.itemKey });
      }
    }

    db.data.processedEvents[eventId] = { event, orderId: order?.id || null, at: Date.now() };
    db.save();
    if (order?.userId) emitBillingUser(order.userId, event);
    return { ok: true, duplicate: false, event, eventId, orderStatus: order?.status || null };
  }],

  // Internal server-side entitlement check used by agents, plugins, projects, etc.
  ['GET', '/internal/check', ({ query }) => {
    const userId = String(query.get('userId') || '');
    const userName = String(query.get('userName') || '');
    const cohort = String(query.get('cohort') || 'standard');
    const itemKey = String(query.get('itemKey') || '');
    return checkAccess(userId, userName, cohort, itemKey);
  }],

  // === PROTECTED ADMIN PANEL ENDPOINTS ===
  ['GET', '/admin/overview', async ({ user }) => {
    requireAdmin(user);
    const { users } = await call('auth', '/search?q=').catch(() => ({ users: [] }));
    const supaAuth = getSupabaseAuthConfig();
    const supaDb = getSupabaseConfig();
    return {
      config: db.data.config,
      razorpayMode: RZP_IS_LIVE ? 'live' : 'trial',
      supabase: {
        configured: !!supaAuth,
        dbSyncEnabled: !!supaDb,
        synced: db.status?.supabaseSynced || false,
        url: supaAuth ? supaAuth.baseUrl : null,
        error: db.status?.lastError || (!supaDb && supaAuth ? 'Auth active; add SUPABASE_SERVICE_ROLE_KEY in .env for server DB sync' : null),
      },
      catalog: Object.values(db.data.catalog),
      coupons: Object.values(db.data.coupons),
      grants: Object.values(db.data.grants).sort((a, b) => b.at - a.at),
      orders: Object.values(db.data.orders).sort((a, b) => b.at - a.at).slice(0, 100),
      auditLog: db.data.auditLog.slice(0, 100),
      users,
    };
  }],

  // Per-user or cohort free grant (permanent or expiring)
  ['POST', '/admin/grants', async ({ user, body }) => {
    requireAdmin(user);
    const targetType = body.targetType === 'cohort' ? 'cohort' : 'user';
    let targetValue = text(body.targetValue, 60, 'Target');
    if (targetType === 'user') {
      const looked = await call('auth', '/lookup?username=' + encodeURIComponent(targetValue.toLowerCase())).catch(() => null);
      targetValue = looked ? looked.name : targetValue.toLowerCase();
    }
    const itemKey = text(body.itemKey || '*', 60, 'Item key');
    const expiresDays = Number(body.expiresDays || 0);
    const expiresAt = expiresDays > 0 ? Date.now() + expiresDays * 864e5 : null;
    const g = {
      id: id(),
      targetType,
      targetValue,
      itemKey,
      note: String(body.note || 'Admin grant').slice(0, 200),
      expiresAt,
      grantedBy: user.name,
      at: Date.now(),
      revokedAt: null,
    };
    db.data.grants[g.id] = g;
    audit(user, 'grant.create', `${targetType}:${targetValue}`, { itemKey, expiresAt, note: g.note });
    db.save();
    broadcastBilling('grant');
    return g;
  }],

  ['DELETE', '/admin/grants/:gid', ({ user, params }) => {
    requireAdmin(user);
    const g = Object.hasOwn(db.data.grants, params.gid) ? db.data.grants[params.gid] : null;
    if (!g) fail(404, 'Grant not found');
    g.revokedAt = Date.now();
    audit(user, 'grant.revoke', `${g.targetType}:${g.targetValue}`, { grantId: g.id, itemKey: g.itemKey });
    db.save();
    broadcastBilling('grant-revoke');
    return { ok: true, grant: g };
  }],

  // Catalog & pricing editor
  ['POST', '/admin/catalog', ({ user, body }) => {
    requireAdmin(user);
    const key = text(body.key, 50, 'Catalog key').toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (['__proto__', 'constructor', 'prototype'].includes(key)) fail(400, 'Invalid catalog key');
    const item = {
      key,
      kind: ['agent', 'feature', 'bundle'].includes(body.kind) ? body.kind : 'feature',
      name: text(body.name, 80, 'Name'),
      description: String(body.description || '').slice(0, 300),
      icon: String(body.icon || 'Sparkles').slice(0, 30),
      badge: String(body.badge || 'PRO').slice(0, 24),
      priceInr: Math.max(0, Math.min(1e6, Number(body.priceInr) || 0)),
      billingMode: body.billingMode === 'subscription' ? 'subscription' : 'one_time',
      intervalDays: body.billingMode === 'subscription' ? Math.max(1, Number(body.intervalDays) || 30) : null,
      unlocks: Array.isArray(body.unlocks) && body.unlocks.length ? body.unlocks : [key],
      visible: body.visible !== false,
      active: body.active !== false,
    };
    db.data.catalog[key] = item;
    audit(user, 'catalog.upsert', key, { name: item.name, priceInr: item.priceInr, visible: item.visible });
    db.save();
    broadcastBilling('catalog');
    return item;
  }],

  ['PATCH', '/admin/catalog/:key', ({ user, params, body }) => {
    requireAdmin(user);
    const item = Object.hasOwn(db.data.catalog, params.key) ? db.data.catalog[params.key] : null;
    if (!item) fail(404, 'Catalog item not found');
    if (body.name !== undefined) item.name = text(body.name, 80, 'Name');
    if (body.description !== undefined) item.description = String(body.description).slice(0, 300);
    if (body.icon !== undefined) item.icon = String(body.icon).slice(0, 30);
    if (body.badge !== undefined) item.badge = String(body.badge).slice(0, 24);
    if (body.priceInr !== undefined) item.priceInr = Math.max(0, Math.min(1e6, Number(body.priceInr) || 0));
    if (body.billingMode !== undefined) item.billingMode = body.billingMode === 'subscription' ? 'subscription' : 'one_time';
    if (body.visible !== undefined) item.visible = !!body.visible;
    if (body.active !== undefined) item.active = !!body.active;
    audit(user, 'catalog.update', item.key, body);
    db.save();
    broadcastBilling('catalog');
    return item;
  }],

  // Coupon manager
  ['POST', '/admin/coupons', ({ user, body }) => {
    requireAdmin(user);
    const code = text(body.code, 32, 'Coupon code').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code || ['__PROTO__', 'CONSTRUCTOR', 'PROTOTYPE'].includes(code)) fail(400, 'Invalid coupon code');
    const type = ['percent', 'flat', 'trial', 'free100'].includes(body.type) ? body.type : 'percent';
    const expiresDays = Number(body.expiresDays || 30);
    const existing = Object.hasOwn(db.data.coupons, code) ? db.data.coupons[code] : null;
    const c = {
      code,
      type,
      value: Math.max(0, Number(body.value) || (type === 'free100' ? 100 : 10)),
      trialDays: type === 'trial' ? Math.max(1, Number(body.trialDays) || 7) : 0,
      globalLimit: Math.max(0, Number(body.globalLimit) || 100),
      perUserLimit: Math.max(0, Number(body.perUserLimit) || 1),
      expiresAt: body.expiresAt ? Number(body.expiresAt) : Date.now() + expiresDays * 864e5,
      eligibleItems: Array.isArray(body.eligibleItems) && body.eligibleItems.length ? body.eligibleItems : ['*'],
      paused: !!body.paused,
      redemptions: existing?.redemptions || 0,
      byUser: existing?.byUser || {},
    };
    db.data.coupons[code] = c;
    audit(user, 'coupon.upsert', code, { type, value: c.value, globalLimit: c.globalLimit });
    db.save();
    return c;
  }],

  ['PATCH', '/admin/coupons/:code', ({ user, params, body }) => {
    requireAdmin(user);
    const code = params.code.toUpperCase();
    const c = Object.hasOwn(db.data.coupons, code) ? db.data.coupons[code] : null;
    if (!c) fail(404, 'Coupon not found');
    if (body.paused !== undefined) c.paused = !!body.paused;
    if (body.globalLimit !== undefined) c.globalLimit = Math.max(0, Number(body.globalLimit) || 0);
    if (body.perUserLimit !== undefined) c.perUserLimit = Math.max(0, Number(body.perUserLimit) || 0);
    if (body.expiresAt !== undefined) c.expiresAt = Number(body.expiresAt);
    if (body.value !== undefined) c.value = Math.max(0, Number(body.value) || 0);
    audit(user, 'coupon.update', code, body);
    db.save();
    return c;
  }],

  // Global App Customization (no redeploy needed)
  ['PATCH', '/admin/config', ({ user, body }) => {
    requireAdmin(user);
    const cfg = db.data.config;
    if (body.appName !== undefined) cfg.appName = text(body.appName, 40, 'App name');
    if (body.tagline !== undefined) cfg.tagline = String(body.tagline).slice(0, 180);
    if (body.currency && CURRENCY_RATES[body.currency]) cfg.currency = body.currency;
    if (body.supportEmail !== undefined) cfg.supportEmail = String(body.supportEmail).slice(0, 120);
    if (body.paywallTitle !== undefined) cfg.paywallTitle = String(body.paywallTitle).slice(0, 120);
    if (body.paywallCopy !== undefined) cfg.paywallCopy = String(body.paywallCopy).slice(0, 300);
    audit(user, 'config.update', 'global', body);
    db.save();
    broadcastBilling('config');
    return cfg;
  }],

  ['GET', '/admin/audit', ({ user }) => {
    requireAdmin(user);
    return { auditLog: db.data.auditLog };
  }],
]);
