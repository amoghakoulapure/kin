import React, { useEffect, useState } from 'react';
import { Gift, History, Pause, Play, Plus, Save, Settings, Shield, Tag, Trash2 } from 'lucide-react';
import { AdminOverview } from '../../hooks/useBilling';
import { api } from '../../lib/kinApi';

interface AdminPanelViewProps {
  adminData: AdminOverview | null;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({ adminData, onRefresh, notify }) => {
  const [tab, setTab] = useState<'grants' | 'catalog' | 'coupons' | 'config' | 'audit'>('grants');

  // Grant form
  const [grantForm, setGrantForm] = useState({ targetType: 'user', targetValue: '', itemKey: '*', expiresDays: '0', note: '' });
  // Coupon form
  const [couponForm, setCouponForm] = useState({ code: '', type: 'percent', value: '25', trialDays: '7', globalLimit: '100', perUserLimit: '1', expiresDays: '30' });
  // Global config form
  const [cfgForm, setCfgForm] = useState({
    appName: adminData?.config.appName || 'KIN',
    tagline: adminData?.config.tagline || '',
    currency: adminData?.config.currency || 'INR',
    supportEmail: adminData?.config.supportEmail || '',
    paywallTitle: adminData?.config.paywallTitle || '',
    paywallCopy: adminData?.config.paywallCopy || '',
  });
  // Inline price/name edits for catalog
  const [priceEdits, setPriceEdits] = useState<Record<string, { name: string; priceInr: string; badge: string }>>({});

  useEffect(() => {
    if (adminData?.config) {
      setCfgForm({
        appName: adminData.config.appName,
        tagline: adminData.config.tagline,
        currency: adminData.config.currency,
        supportEmail: adminData.config.supportEmail,
        paywallTitle: adminData.config.paywallTitle,
        paywallCopy: adminData.config.paywallCopy,
      });
    }
  }, [adminData?.config]);

  if (!adminData) {
    return (
      <div className="notebook-sheet p-6 text-sm text-[#555D70]">
        Loading Admin Control Room… (Admin privileges required).
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#17191E]">
            <Shield className="h-5 w-5 text-[#5267FF]" /> Admin Customization &amp; Overrides
          </h1>
          <p className="text-xs text-[#555D70]">
            Grant free access per user/cohort, edit catalog prices &amp; labels, manage coupons, customize global branding without redeploys, and inspect the audit log.
          </p>
        </div>
      </div>

      {/* Admin Section Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E5E2D9] pb-2">
        {(
          [
            ['grants', 'Per-User Grants', Gift],
            ['catalog', 'Catalog & Pricing', Save],
            ['coupons', 'Coupons', Tag],
            ['config', 'Global Branding', Settings],
            ['audit', `Audit Log (${adminData.auditLog.length})`, History],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={tab === k ? 'kin-btn-primary !py-1.5 text-xs' : 'kin-btn-ghost !py-1.5 text-xs'}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* 1. PER-USER & COHORT FREE GRANTS */}
      {tab === 'grants' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            className="notebook-sheet p-4 space-y-3 lg:col-span-5"
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api('/billing/admin/grants', 'POST', {
                  ...grantForm,
                  expiresDays: Number(grantForm.expiresDays) || 0,
                });
                setGrantForm(p => ({ ...p, targetValue: '', note: '' }));
                await onRefresh();
                notify('Free override grant applied & audited');
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <div className="font-mono text-xs font-semibold uppercase text-[#5267FF]">Grant Free Access</div>
            <div className="grid grid-cols-2 gap-2">
              <select
                className="kin-input text-xs"
                value={grantForm.targetType}
                onChange={e => setGrantForm(p => ({ ...p, targetType: e.target.value }))}
              >
                <option value="user">Specific User</option>
                <option value="cohort">User Cohort</option>
              </select>
              <input
                className="kin-input text-xs"
                placeholder={grantForm.targetType === 'user' ? 'Username (e.g. bala)' : 'Cohort (e.g. standard)'}
                value={grantForm.targetValue}
                onChange={e => setGrantForm(p => ({ ...p, targetValue: e.target.value }))}
                required
              />
            </div>
            <select
              className="kin-input text-xs"
              value={grantForm.itemKey}
              onChange={e => setGrantForm(p => ({ ...p, itemKey: e.target.value }))}
            >
              <option value="*">* — Entire App Free (All Agents &amp; Features)</option>
              {adminData.catalog.map(c => (
                <option key={c.key} value={c.key}>
                  {c.name} ({c.key})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                className="kin-input text-xs"
                type="number"
                min={0}
                placeholder="Expires in days (0 = permanent)"
                value={grantForm.expiresDays}
                onChange={e => setGrantForm(p => ({ ...p, expiresDays: e.target.value }))}
              />
              <input
                className="kin-input text-xs"
                placeholder="Reason / note"
                value={grantForm.note}
                onChange={e => setGrantForm(p => ({ ...p, note: e.target.value }))}
              />
            </div>
            <button type="submit" className="kin-btn-primary w-full text-xs">
              <Gift className="h-3.5 w-3.5" /> Apply Override Grant
            </button>
          </form>

          <div className="notebook-sheet p-4 space-y-2.5 lg:col-span-7">
            <div className="font-mono text-xs font-semibold uppercase text-[#6B7280]">
              Active &amp; Historical Grants ({adminData.grants.length})
            </div>
            {adminData.grants.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No manual grants yet.</p>
            ) : (
              adminData.grants.map(g => (
                <div key={g.id} className="flex items-center justify-between rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] p-3 text-xs">
                  <div>
                    <div className="font-semibold">
                      {g.targetType}:{g.targetValue} → <span className="font-mono text-[#5267FF]">{g.itemKey}</span>
                    </div>
                    <div className="text-[11px] text-[#6B7280]">
                      {g.note} · by @{g.grantedBy} · {g.expiresAt ? `expires ${new Date(g.expiresAt).toLocaleDateString()}` : 'permanent'}
                    </div>
                  </div>
                  {g.revokedAt ? (
                    <span className="font-mono text-[10.5px] text-rose-600">REVOKED</span>
                  ) : (
                    <button
                      type="button"
                      className="kin-btn-ghost !py-1 text-xs !text-rose-600"
                      onClick={async () => {
                        await api(`/billing/admin/grants/${g.id}`, 'DELETE');
                        await onRefresh();
                        notify('Grant revoked');
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Revoke
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 2. CATALOG & PRICING EDITOR */}
      {tab === 'catalog' && (
        <div className="space-y-3">
          {adminData.catalog.map(c => {
            const edit = priceEdits[c.key] || { name: c.name, priceInr: String(c.priceInr), badge: c.badge };
            return (
              <div key={c.key} className="notebook-sheet p-4 grid grid-cols-1 gap-3 md:grid-cols-12 items-center">
                <div className="md:col-span-4">
                  <div className="font-mono text-[10.5px] text-[#6B7280]">{c.key} · {c.kind}</div>
                  <input
                    className="kin-input mt-1 !py-1 text-xs font-semibold"
                    value={edit.name}
                    onChange={e => setPriceEdits(p => ({ ...p, [c.key]: { ...edit, name: e.target.value } }))}
                  />
                </div>
                <div className="md:col-span-2">
                  <div className="font-mono text-[10px] text-[#6B7280]">Badge</div>
                  <input
                    className="kin-input mt-1 !py-1 font-mono text-xs"
                    value={edit.badge}
                    onChange={e => setPriceEdits(p => ({ ...p, [c.key]: { ...edit, badge: e.target.value } }))}
                  />
                </div>
                <div className="md:col-span-2">
                  <div className="font-mono text-[10px] text-[#6B7280]">Price (INR)</div>
                  <input
                    className="kin-input mt-1 !py-1 font-mono text-xs"
                    type="number"
                    min={0}
                    value={edit.priceInr}
                    onChange={e => setPriceEdits(p => ({ ...p, [c.key]: { ...edit, priceInr: e.target.value } }))}
                  />
                </div>
                <div className="flex items-center gap-2 md:col-span-4 md:justify-end">
                  <button
                    type="button"
                    className="kin-btn-ghost !py-1 text-xs"
                    onClick={async () => {
                      await api(`/billing/admin/catalog/${c.key}`, 'PATCH', { visible: !c.visible });
                      await onRefresh();
                      notify(`${c.name} visibility updated`);
                    }}
                  >
                    {c.visible ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    className="kin-btn-primary !py-1 text-xs"
                    onClick={async () => {
                      await api(`/billing/admin/catalog/${c.key}`, 'PATCH', {
                        name: edit.name,
                        badge: edit.badge,
                        priceInr: Number(edit.priceInr) || 0,
                      });
                      await onRefresh();
                      notify(`Saved ${edit.name}`);
                    }}
                  >
                    <Save className="h-3.5 w-3.5" /> Save
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. COUPON MANAGER */}
      {tab === 'coupons' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            className="notebook-sheet p-4 space-y-3 lg:col-span-5"
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api('/billing/admin/coupons', 'POST', {
                  ...couponForm,
                  value: Number(couponForm.value) || 0,
                  trialDays: Number(couponForm.trialDays) || 7,
                  globalLimit: Number(couponForm.globalLimit) || 100,
                  perUserLimit: Number(couponForm.perUserLimit) || 1,
                  expiresDays: Number(couponForm.expiresDays) || 30,
                });
                setCouponForm(p => ({ ...p, code: '' }));
                await onRefresh();
                notify('Coupon saved');
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <div className="font-mono text-xs font-semibold uppercase text-[#5267FF]">Create Promo Coupon</div>
            <input
              className="kin-input font-mono uppercase text-xs"
              placeholder="CODE (e.g. LAUNCH50)"
              value={couponForm.code}
              onChange={e => setCouponForm(p => ({ ...p, code: e.target.value }))}
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <select className="kin-input text-xs" value={couponForm.type} onChange={e => setCouponForm(p => ({ ...p, type: e.target.value }))}>
                <option value="percent">% Off</option>
                <option value="flat">Flat Amount Off</option>
                <option value="trial">Free Trial (Days)</option>
                <option value="free100">100% Off (Bypass)</option>
              </select>
              <input
                className="kin-input text-xs"
                type="number"
                placeholder={couponForm.type === 'trial' ? 'Trial days' : 'Value'}
                value={couponForm.type === 'trial' ? couponForm.trialDays : couponForm.value}
                onChange={e =>
                  setCouponForm(p =>
                    couponForm.type === 'trial' ? { ...p, trialDays: e.target.value } : { ...p, value: e.target.value }
                  )
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input className="kin-input text-xs" type="number" placeholder="Global max" value={couponForm.globalLimit} onChange={e => setCouponForm(p => ({ ...p, globalLimit: e.target.value }))} />
              <input className="kin-input text-xs" type="number" placeholder="Per user" value={couponForm.perUserLimit} onChange={e => setCouponForm(p => ({ ...p, perUserLimit: e.target.value }))} />
              <input className="kin-input text-xs" type="number" placeholder="Valid days" value={couponForm.expiresDays} onChange={e => setCouponForm(p => ({ ...p, expiresDays: e.target.value }))} />
            </div>
            <button type="submit" className="kin-btn-primary w-full text-xs">
              <Plus className="h-3.5 w-3.5" /> Create / Update Coupon
            </button>
          </form>

          <div className="notebook-sheet p-4 space-y-2.5 lg:col-span-7">
            <div className="font-mono text-xs font-semibold uppercase text-[#6B7280]">
              Coupons &amp; Redemptions ({adminData.coupons.length})
            </div>
            {adminData.coupons.map(c => (
              <div key={c.code} className="flex items-center justify-between rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] p-3 text-xs">
                <div>
                  <div className="font-mono font-bold text-[#17191E]">
                    {c.code}{' '}
                    <span className="font-normal text-[#5267FF]">
                      ({c.type === 'trial' ? `${c.trialDays}d trial` : c.type === 'free100' ? '100% OFF' : `${c.value} ${c.type}`})
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6B7280]">
                    Redeemed: <strong>{c.redemptions}</strong> / {c.globalLimit || '∞'} · exp {new Date(c.expiresAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  className="kin-btn-ghost !py-1 text-xs"
                  onClick={async () => {
                    await api(`/billing/admin/coupons/${c.code}`, 'PATCH', { paused: !c.paused });
                    await onRefresh();
                    notify(`${c.code} ${c.paused ? 'resumed' : 'paused'}`);
                  }}
                >
                  {c.paused ? <Play className="h-3 w-3 text-emerald-600" /> : <Pause className="h-3 w-3 text-amber-600" />}
                  {c.paused ? 'Resume' : 'Pause'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. GLOBAL BRANDING & PAYWALL CUSTOMIZATION */}
      {tab === 'config' && (
        <div className="space-y-4 max-w-2xl">
          {/* Live Infrastructure Status: Supabase & Razorpay Trial Mode */}
          <div className="notebook-sheet p-4 space-y-2 text-xs">
            <div className="font-mono text-[11px] font-semibold uppercase text-[#5267FF]">
              Database &amp; Payment Environment Status
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F7F6F2] px-3 py-2">
              <span>
                <strong>Supabase:</strong>{' '}
                {adminData.supabase?.configured ? adminData.supabase.url : 'Not configured (using local JSON)'}
              </span>
              <span
                className={`kin-badge ${
                  adminData.supabase?.synced
                    ? 'bg-emerald-100 text-emerald-800'
                    : adminData.supabase?.configured
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {adminData.supabase?.synced
                  ? '● Synced'
                  : adminData.supabase?.configured
                    ? 'Run supabase/schema.sql'
                    : 'Local Only'}
              </span>
            </div>
            {adminData.supabase?.error && (
              <div className="font-mono text-[10.5px] text-amber-800">{adminData.supabase.error}</div>
            )}
            <div className="flex items-center justify-between rounded-lg bg-[#F7F6F2] px-3 py-2">
              <span>
                <strong>Razorpay Checkout:</strong> {adminData.razorpayMode === 'live' ? 'Live Keys Active' : 'Trial / Sandbox Mode'}
              </span>
              <span className="kin-badge bg-[#5267FF]/10 text-[#5267FF]">
                {adminData.razorpayMode === 'live' ? 'LIVE' : 'TRIAL'}
              </span>
            </div>
          </div>

          <form
            className="notebook-sheet p-5 space-y-3"
            onSubmit={async e => {
              e.preventDefault();
              await api('/billing/admin/config', 'PATCH', cfgForm);
              await onRefresh();
              notify('Global app branding & paywall config updated live!');
            }}
          >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">App Name (e.g. KIN or KIM)</label>
              <input className="kin-input" value={cfgForm.appName} onChange={e => setCfgForm(p => ({ ...p, appName: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Default Currency</label>
              <select className="kin-input" value={cfgForm.currency} onChange={e => setCfgForm(p => ({ ...p, currency: e.target.value as 'INR' | 'USD' | 'EUR' }))}>
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Tagline</label>
            <input className="kin-input" value={cfgForm.tagline} onChange={e => setCfgForm(p => ({ ...p, tagline: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Support Contact Email</label>
            <input className="kin-input" value={cfgForm.supportEmail} onChange={e => setCfgForm(p => ({ ...p, supportEmail: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Paywall Headline</label>
            <input className="kin-input" value={cfgForm.paywallTitle} onChange={e => setCfgForm(p => ({ ...p, paywallTitle: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Paywall Copy</label>
            <textarea className="kin-input min-h-[68px]" value={cfgForm.paywallCopy} onChange={e => setCfgForm(p => ({ ...p, paywallCopy: e.target.value }))} />
          </div>
          <button type="submit" className="kin-btn-primary">
            <Save className="h-4 w-4" /> Save Live Config (No Redeploy)
          </button>
        </form>
        </div>
      )}

      {/* 5. AUDIT LOG */}
      {tab === 'audit' && (
        <div className="notebook-sheet p-4 space-y-2">
          {adminData.auditLog.length === 0 ? (
            <p className="text-xs text-[#6B7280]">No admin audit entries recorded yet.</p>
          ) : (
            adminData.auditLog.map(a => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] py-2 text-xs">
                <div>
                  <span className="font-mono font-semibold text-[#5267FF]">{a.action}</span>{' '}
                  <span className="text-[#17191E]">on <strong>{a.target}</strong></span>{' '}
                  <span className="text-[#6B7280]">by @{a.actor}</span>
                </div>
                <span className="font-mono text-[10.5px] text-[#6B7280]">{new Date(a.at).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
