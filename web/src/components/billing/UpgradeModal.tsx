import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Lock, Sparkles, Tag, X } from 'lucide-react';
import { api, BillingConfig, CatalogItem } from '../../lib/kinApi';

interface UpgradeModalProps {
  item: CatalogItem | null;
  config: BillingConfig;
  currencySymbol: string;
  onClose: () => void;
  onUnlocked: () => Promise<void>;
  notify: (msg: string) => void;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

async function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return true;
  return new Promise(resolve => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  item,
  config,
  currencySymbol,
  onClose,
  onUnlocked,
  notify,
}) => {
  const [couponCode, setCouponCode] = useState('');
  const [preview, setPreview] = useState<{
    code: string;
    type: string;
    trialDays: number;
    baseAmount: number;
    discountAmount: number;
    finalAmount: number;
    bypassRazorpay: boolean;
  } | null>(null);
  const [pendingSandboxOrder, setPendingSandboxOrder] = useState<{
    orderId: string;
    razorpayOrderId: string;
    amount: number;
    currency: string;
    trialToken?: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!item) return null;

  const basePrice = item.displayPrice ?? item.priceInr;
  const finalPrice = preview ? preview.finalAmount : basePrice;

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setBusy(true);
    try {
      const out = await api<{
        code: string;
        type: string;
        trialDays: number;
        baseAmount: number;
        discountAmount: number;
        finalAmount: number;
        bypassRazorpay: boolean;
      }>('/billing/coupons/validate', 'POST', {
        code: couponCode.trim(),
        itemKey: item.key,
        currency: config.currency,
      });
      setPreview(out);
      notify(out.bypassRazorpay ? `Coupon ${out.code} makes this ₹0 — instant unlock!` : `Applied ${out.code}`);
    } catch (err) {
      setPreview(null);
      notify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const startCheckout = async () => {
    setBusy(true);
    try {
      const res = await api<{
        unlockedImmediately: boolean;
        order: { id: string; finalAmount: number; currency: string };
        razorpay?: { keyId: string; orderId: string; amount: number; currency: string; mode: 'live' | 'sandbox'; trialToken?: string; name: string; description: string };
      }>('/billing/checkout/order', 'POST', {
        itemKey: item.key,
        currency: config.currency,
        couponCode: preview?.code || couponCode.trim() || undefined,
      });

      if (res.unlockedImmediately) {
        await onUnlocked();
        notify(`Unlocked ${item.name} — ₹0 receipt recorded!`);
        onClose();
        return;
      }

      if (res.razorpay?.mode === 'live') {
        const loaded = await loadRazorpayScript();
        if (loaded && window.Razorpay) {
          const rzp = new window.Razorpay({
            key: res.razorpay.keyId,
            amount: res.razorpay.amount,
            currency: res.razorpay.currency,
            name: res.razorpay.name,
            description: res.razorpay.description,
            order_id: res.razorpay.orderId,
            handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
              await api('/billing/checkout/verify', 'POST', { orderId: res.order.id, ...resp });
              await onUnlocked();
              notify(`Payment confirmed! ${item.name} unlocked.`);
              onClose();
            },
          });
          rzp.open();
          return;
        }
      }

      // Clean Razorpay Sandbox confirmation when live keys are not configured
      setPendingSandboxOrder({
        orderId: res.order.id,
        razorpayOrderId: res.razorpay?.orderId || res.order.id,
        amount: res.order.finalAmount,
        currency: res.order.currency,
        trialToken: res.razorpay?.trialToken,
      });
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirmSandboxPayment = async () => {
    if (!pendingSandboxOrder) return;
    setBusy(true);
    try {
      await api('/billing/checkout/verify', 'POST', {
        orderId: pendingSandboxOrder.orderId,
        razorpay_order_id: pendingSandboxOrder.razorpayOrderId,
        razorpay_payment_id: 'pay_sandbox_' + Date.now(),
        razorpay_signature: 'sandbox_verified',
        trialToken: pendingSandboxOrder.trialToken,
      });
      await onUnlocked();
      notify(`Razorpay payment verified! ${item.name} unlocked.`);
      onClose();
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onClick={onClose}>
      <div className="notebook-sheet w-full max-w-lg p-6 space-y-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#5267FF]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#5267FF]">
              <Lock className="h-3 w-3" /> {item.badge}
            </span>
            <h2 className="mt-1 text-lg font-bold text-[#17191E]">{item.name}</h2>
            <p className="text-xs text-[#555D70]">{config.paywallCopy}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-[#6B7280] hover:bg-[#F1EFE8]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="rounded-lg border border-[#E5E2D9] bg-[#F7F6F2] p-3 text-xs leading-relaxed text-[#374151]">
          {item.description}
        </p>

        {/* Coupon & Promo Code Box */}
        {!pendingSandboxOrder && (
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#374151]">
              <Tag className="h-3.5 w-3.5 text-[#5267FF]" /> Promo / Coupon Code
            </label>
            <div className="flex gap-2">
              <input
                className="kin-input font-mono uppercase text-xs"
                placeholder="Try WELCOME20, FLAT100, TRIAL7, or FREE100"
                value={couponCode}
                onChange={e => setCouponCode(e.target.value)}
              />
              <button type="button" disabled={busy} onClick={applyCoupon} className="kin-btn-ghost shrink-0 text-xs">
                Apply
              </button>
            </div>
            {preview && (
              <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
                <span>
                  Code <strong className="font-mono">{preview.code}</strong> applied
                  {preview.type === 'trial' ? ` (${preview.trialDays}-day free trial)` : ''}
                </span>
                <span className="font-mono font-semibold">
                  −{currencySymbol}
                  {preview.discountAmount}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Pricing Breakdown */}
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-3.5 space-y-1.5 text-xs">
          <div className="flex justify-between text-[#555D70]">
            <span>
              {item.name} ({item.billingMode === 'subscription' ? 'Monthly Subscription' : 'One-Time Unlock'})
            </span>
            <span className="font-mono">
              {currencySymbol}
              {basePrice}
            </span>
          </div>
          {preview && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount ({preview.code})</span>
              <span className="font-mono">
                −{currencySymbol}
                {preview.discountAmount}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-[#E5E2D9] pt-2 text-sm font-bold text-[#17191E]">
            <span>Payable Total ({config.currency})</span>
            <span className="font-mono text-[#5267FF]">
              {currencySymbol}
              {finalPrice}
            </span>
          </div>
        </div>

        {!pendingSandboxOrder ? (
          <button type="button" disabled={busy} onClick={startCheckout} className="kin-btn-primary w-full py-2.5">
            {finalPrice === 0 ? (
              <>
                <Sparkles className="h-4 w-4" /> Unlock Instantly ({currencySymbol}0 — No Card Needed)
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4" /> Pay {currencySymbol}
                {finalPrice} with Razorpay
              </>
            )}
          </button>
        ) : (
          <div className="rounded-xl border border-[#5267FF]/35 bg-[#5267FF]/5 p-4 space-y-3 text-xs">
            <div className="font-semibold text-[#17191E]">Razorpay Sandbox Checkout Ready</div>
            <div className="font-mono text-[11px] text-[#4B5263]">
              Order: {pendingSandboxOrder.razorpayOrderId} · Amount: {currencySymbol}
              {pendingSandboxOrder.amount} {pendingSandboxOrder.currency}
            </div>
            <p className="text-[#555D70]">
              Set <code className="font-mono">RAZORPAY_KEY_ID</code> &amp; <code className="font-mono">RAZORPAY_KEY_SECRET</code> in <code className="font-mono">.env</code> for live UPI/Card popups. Confirm below to simulate verified capture.
            </p>
            <button type="button" disabled={busy} onClick={confirmSandboxPayment} className="kin-btn-primary w-full">
              <CheckCircle2 className="h-4 w-4" /> Complete Verified Razorpay Payment
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
