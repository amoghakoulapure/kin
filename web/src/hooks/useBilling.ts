import { useCallback, useEffect, useState } from 'react';
import {
  AdminGrant,
  api,
  AuditEntry,
  BillingConfig,
  CatalogItem,
  CouponItem,
  Entitlement,
  PaymentReceipt,
} from '../lib/kinApi';

const DEFAULT_CONFIG: BillingConfig = {
  appName: 'KIN',
  tagline: 'Tactile Project Management, Sprint Plan, Agents & Client Portals',
  currency: 'INR',
  supportEmail: 'support@kin.local',
  paywallTitle: 'Unlock Paid Agents & Studio Pro Features',
  paywallCopy: 'Pay securely via Razorpay (UPI, Cards, NetBanking) or apply a promo code.',
};

export interface AdminOverview {
  config: BillingConfig;
  razorpayMode?: 'live' | 'trial';
  supabase?: { configured: boolean; synced: boolean; url: string | null; error: string | null };
  catalog: CatalogItem[];
  coupons: CouponItem[];
  grants: AdminGrant[];
  orders: PaymentReceipt[];
  auditLog: AuditEntry[];
  users: { id: string; name: string; cohort: string; isAdmin: boolean }[];
}

export function useBilling(signedIn: boolean, isAdmin: boolean) {
  const [config, setConfig] = useState<BillingConfig>(DEFAULT_CONFIG);
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [razorpayMode, setRazorpayMode] = useState<'live' | 'sandbox'>('sandbox');
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [allUnlocked, setAllUnlocked] = useState(false);
  const [adminData, setAdminData] = useState<AdminOverview | null>(null);

  const refreshPublic = useCallback(async () => {
    try {
      const pub = await api<{
        config: BillingConfig;
        currencySymbol: string;
        razorpayMode: 'live' | 'sandbox';
        catalog: CatalogItem[];
      }>('/billing/public/config');
      setConfig(pub.config);
      setCurrencySymbol(pub.currencySymbol);
      setRazorpayMode(pub.razorpayMode);
      if (!signedIn) setCatalog(pub.catalog);
    } catch {
      // keep defaults when offline
    }
  }, [signedIn]);

  const refreshBilling = useCallback(async () => {
    if (!signedIn) {
      setEntitlements([]);
      setReceipts([]);
      setAllUnlocked(false);
      await refreshPublic();
      return;
    }
    try {
      const me = await api<{
        config: BillingConfig;
        currencySymbol: string;
        razorpayMode: 'live' | 'sandbox';
        entitlements: Entitlement[];
        allUnlocked: boolean;
        catalog: CatalogItem[];
        receipts: PaymentReceipt[];
      }>('/billing/me');
      setConfig(me.config);
      setCurrencySymbol(me.currencySymbol);
      setRazorpayMode(me.razorpayMode);
      setEntitlements(me.entitlements);
      setAllUnlocked(me.allUnlocked);
      setCatalog(me.catalog);
      setReceipts(me.receipts);
    } catch {
      // ignore if billing service unavailable
    }
  }, [signedIn, refreshPublic]);

  const refreshAdmin = useCallback(async () => {
    if (!signedIn || !isAdmin) {
      setAdminData(null);
      return;
    }
    try {
      const data = await api<AdminOverview>('/billing/admin/overview');
      setAdminData(data);
    } catch {
      // ignore
    }
  }, [signedIn, isAdmin]);

  useEffect(() => {
    refreshBilling();
  }, [refreshBilling]);

  useEffect(() => {
    if (isAdmin) refreshAdmin();
  }, [isAdmin, refreshAdmin]);

  // Live SSE auto-sync when Admin updates branding/catalog/grants or a Razorpay webhook settles
  useEffect(() => {
    if (!signedIn) return;
    const onSse = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type?: string }>).detail;
      if (detail?.type === 'billing-updated') {
        refreshBilling();
        if (isAdmin) refreshAdmin();
      }
    };
    window.addEventListener('kin:sse', onSse);
    return () => window.removeEventListener('kin:sse', onSse);
  }, [signedIn, isAdmin, refreshBilling, refreshAdmin]);

  const hasAccess = useCallback(
    (itemKey: string) => {
      if (allUnlocked) return true;
      const item = catalog.find(c => c.key === itemKey);
      if (item) return !!item.unlocked;
      return entitlements.some(e => e.itemKey === '*' || e.itemKey === itemKey);
    },
    [allUnlocked, catalog, entitlements]
  );

  return {
    config,
    currencySymbol,
    razorpayMode,
    catalog,
    entitlements,
    receipts,
    allUnlocked,
    adminData,
    hasAccess,
    refreshBilling,
    refreshAdmin,
  };
}
