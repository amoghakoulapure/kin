import React from 'react';
import { CheckCircle2, CreditCard, Crown, Lock, Receipt, ShieldCheck, Sparkles } from 'lucide-react';
import { BillingConfig, CatalogItem, Entitlement, PaymentReceipt } from '../../lib/kinApi';

interface BillingViewProps {
  config: BillingConfig;
  currencySymbol: string;
  razorpayMode: 'live' | 'sandbox';
  catalog: CatalogItem[];
  entitlements: Entitlement[];
  receipts: PaymentReceipt[];
  onSelectUpgrade: (item: CatalogItem) => void;
}

const ORDER_BADGE: Record<string, string> = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  refunded: 'bg-slate-100 text-slate-700 border-slate-300',
  disputed: 'bg-rose-100 text-rose-800 border-rose-300',
};

export const BillingView: React.FC<BillingViewProps> = ({
  config,
  currencySymbol,
  razorpayMode,
  catalog,
  entitlements,
  receipts,
  onSelectUpgrade,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[#17191E]">{config.paywallTitle}</h1>
          <p className="text-xs text-[#555D70]">{config.paywallCopy}</p>
        </div>
        <span className="kin-badge border border-[#E5E2D9] bg-white text-[#374151]">
          <CreditCard className="h-3 w-3 text-[#5267FF]" />
          Razorpay · {config.currency} ({razorpayMode})
        </span>
      </div>

      {/* Active Entitlements Strip */}
      <section className="notebook-sheet p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase text-[#374151]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Your Active Entitlements ({entitlements.length})
          </h2>
          <span className="text-[11px] text-[#6B7280]">Enforced server-side across APIs &amp; webhooks</span>
        </div>
        {entitlements.length === 0 ? (
          <p className="text-xs text-[#6B7280]">
            You are on the Free tier (core boards, chat, calls, built-in agents &amp; sample plugins included). Unlock Pro agents or features below.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {entitlements.map(e => (
              <div
                key={e.id}
                className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs text-emerald-950"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <strong className="font-mono">{e.itemKey === '*' ? 'ALL FEATURES (ADMIN GRANT)' : e.itemKey}</strong>
                <span className="text-[10.5px] text-emerald-800/80">
                  via {e.source}
                  {e.expiresAt ? ` · exp ${new Date(e.expiresAt).toLocaleDateString()}` : ' · permanent'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Paid Agents & Gated Features Catalog */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {catalog.map(item => (
          <div
            key={item.key}
            className={`notebook-sheet p-4 flex flex-col justify-between gap-3 ${
              item.kind === 'bundle' ? 'border-[#5267FF]/45 bg-[#FAF9FF]' : ''
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="kin-badge bg-[#17191E]/6 text-[#17191E]">
                  {item.kind === 'bundle' ? <Crown className="h-3 w-3 text-amber-500" /> : <Sparkles className="h-3 w-3 text-[#5267FF]" />}
                  {item.badge}
                </span>
                {item.unlocked ? (
                  <span className="kin-badge bg-emerald-50 text-emerald-700">✓ Unlocked</span>
                ) : (
                  <span className="kin-badge bg-amber-50 text-amber-800">
                    <Lock className="h-3 w-3" /> Locked
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-[#17191E]">{item.name}</h3>
              <p className="text-xs leading-relaxed text-[#555D70]">{item.description}</p>
            </div>

            <div className="flex items-center justify-between border-t border-[#E5E2D9] pt-3">
              <div>
                <span className="font-mono text-lg font-bold text-[#17191E]">
                  {currencySymbol}
                  {item.displayPrice ?? item.priceInr}
                </span>
                <span className="ml-1 text-[11px] text-[#6B7280]">
                  {item.billingMode === 'subscription' ? '/ month' : 'one-time'}
                </span>
              </div>
              {item.unlocked ? (
                <span className="font-mono text-xs font-semibold text-emerald-700">Active</span>
              ) : (
                <button type="button" onClick={() => onSelectUpgrade(item)} className="kin-btn-primary !py-1.5 text-xs">
                  Unlock →
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Payment Receipts & Applied Discounts */}
      <section className="notebook-sheet p-4 space-y-3">
        <h2 className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase text-[#374151]">
          <Receipt className="h-4 w-4 text-[#5267FF]" /> Receipts &amp; Payment History ({receipts.length})
        </h2>
        {receipts.length === 0 ? (
          <p className="text-xs text-[#6B7280]">No orders or receipts yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E2D9] font-mono text-[10.5px] uppercase text-[#6B7280]">
                <tr>
                  <th className="py-2 pr-3">Receipt</th>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Coupon</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {receipts.map(r => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#555D70]">{r.id}</td>
                    <td className="py-2 pr-3 font-medium text-[#17191E]">{r.itemName}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-emerald-700">
                      {r.couponCode ? `${r.couponCode} (−${r.discountAmount})` : '—'}
                    </td>
                    <td className="py-2 pr-3 font-mono font-semibold">
                      {r.currency} {r.finalAmount}
                    </td>
                    <td className="py-2 pr-3">
                      <span className={`kin-badge border uppercase ${ORDER_BADGE[r.status] || ''}`}>{r.status}</span>
                    </td>
                    <td className="py-2 font-mono text-[11px] text-[#6B7280]">{new Date(r.at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
