import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Kanban,
  Lock,
  MessageSquare,
  Plug,
  ShieldCheck,
  Terminal,
  Users,
  Video,
} from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api } from '../../lib/kinApi';
import { KinBrand } from '../KinBrand';

interface LandingAuthViewProps {
  onOpenFolio: () => void;
}

const SERVICES_TABLE = [
  { name: 'gateway', port: '8080', job: 'Web app, revocable session check, rate limits, routing' },
  { name: 'auth', port: '4001', job: 'Usernames, passwords, revocable tokens, email & reset' },
  { name: 'social', port: '4002', job: 'Friend requests, connections, block & report' },
  { name: 'chat', port: '4003', job: 'Groups, channels, DMs, roles/kick, live SSE updates' },
  { name: 'calls', port: '4004', job: 'WebRTC voice, video & screen-share (≤6) + TURN ICE' },
  { name: 'agents', port: '4005', job: 'Per-group agents, small models (MODEL_URL), JSONL export' },
  { name: 'plugins', port: '4006', job: 'Signed HMAC-SHA256 slash-command plugins (/poll, /standup)' },
  { name: 'work', port: '4007', job: 'Tickets, subtasks, comments, Sprint Plan loop & Pods' },
  { name: 'sim', port: '4008', job: 'Work Sim (KIN-142) with isolated child-process sandbox' },
  { name: 'dossier', port: '4009', job: 'Evidence-backed scores with student-controlled sharing' },
];

export const LandingAuthView: React.FC<LandingAuthViewProps> = ({ onOpenFolio }) => {
  const { login, register, notify, offlinePreview } = useKin();
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7FA] text-[#17191E]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-[#E4E7EE] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <KinBrand variant="wordmark" className="h-7 w-auto" />
            <span className="hidden sm:inline-block rounded-full bg-[#5267FF]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#5267FF]">
              Project Management & Sprint Plan
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onOpenFolio} className="kin-btn-ghost text-xs">
              <BookOpen className="h-3.5 w-3.5 text-[#5267FF]" />
              3D Folio View
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-14">
        {/* Left: README-Driven Product & Sprint Architecture */}
        <section className="space-y-8 lg:col-span-7">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E4E7EE] bg-white px-3 py-1 font-mono text-xs text-[#5267FF]">
              <KinBrand variant="mark" className="h-3.5 w-3.5" />
              <span>Node 22 · Microservices · Zero-friction local & Docker stack</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#17191E] sm:text-4xl">
              Groups, chat, calls, agents, plugins, tickets &amp; sprints — in one workspace.
            </h1>
            <p className="max-w-2xl text-[15px] leading-relaxed text-[#4B5263]">
              Plan sprints, move Kanban tickets with subtasks and comments, talk live over WebRTC rooms, train group-owned agents, run signed slash-command plugins, test code in the isolated <code className="rounded bg-[#E4E7EE]/70 px-1.5 py-0.5 font-mono text-xs text-[#17191E]">KIN-142</code> sandbox, match into 3-person Pods, and control what recruiters see in your Dossier.
            </p>
          </div>

          {/* Feature Pillars matching README.md */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { icon: Kanban, title: 'Tickets & Sprint Plan', desc: 'Kanban boards with subtasks & comments plus the full Sprint loop: post, apply, pick, submit, review.' },
              { icon: MessageSquare, title: 'Groups, Channels & SSE Chat', desc: 'Friend-gated groups, DMs, live Server-Sent Events, roles/kick moderation, and transcript exports.' },
              { icon: Video, title: 'WebRTC Mesh Calls (≤6)', desc: 'Direct browser voice, video, and screen sharing with ephemeral TURN REST credential support.' },
              { icon: Bot, title: 'Teachable Group Agents', desc: 'Built-in TF-IDF matching or hosted small models via MODEL_URL, JSONL export & user log deletion.' },
              { icon: Plug, title: 'Signed Slash Plugins', desc: 'Built-in /poll and /standup plus custom HMAC-SHA256 webhooks verified via x-kin-signature.' },
              { icon: Terminal, title: 'Work Sim, Pods & Dossier', desc: 'Isolated KIN-142 sandbox runner, 3-stranger Pod matching, and student-scoped recruiter links.' },
            ].map(f => (
              <div key={f.title} className="kin-card p-4 flex items-start gap-3">
                <div className="rounded-lg bg-[#5267FF]/10 p-2 text-[#5267FF]">
                  <f.icon className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#17191E]">{f.title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#555D70]">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Live Service Topology Table from README.md */}
          <div className="kin-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] bg-[#FAFBFD] px-4 py-2.5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#17191E]">
                Service Architecture (README.md)
              </span>
              <span className="font-mono text-[11px] text-[#555D70]">10 services · 1 public gateway</span>
            </div>
            <div className="divide-y divide-[#EFF1F6] text-xs">
              {SERVICES_TABLE.map(row => (
                <div key={row.name} className="grid grid-cols-12 items-center gap-2 px-4 py-2">
                  <span className="col-span-3 font-mono font-semibold text-[#17191E]">{row.name}</span>
                  <span className="col-span-2 font-mono text-[#5267FF]">:{row.port}</span>
                  <span className="col-span-7 text-[#4B5263]">{row.job}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Authentication Card */}
        <section className="lg:col-span-5">
          <div className="kin-card sticky top-20 p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <KinBrand variant="icon" className="h-9 w-9 rounded-lg" />
                <div>
                  <h2 className="text-base font-semibold text-[#17191E]">Open KIN Workspace</h2>
                  <p className="text-xs text-[#555D70]">Revocable sessions · HttpOnly cookies &amp; Bearer</p>
                </div>
              </div>
            </div>

            {offlinePreview && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                Gateway API not detected on <code className="font-mono">localhost:8080</code>. Start all services with{' '}
                <code className="font-mono font-semibold">node run-all.js</code> to sign in.
              </div>
            )}

            <div className="grid grid-cols-3 rounded-lg bg-[#F1F3F8] p-1 text-xs font-medium">
              {(
                [
                  ['login', 'Sign In'],
                  ['register', 'Create Account'],
                  ['reset', 'Reset Password'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`rounded-md py-1.5 transition ${
                    tab === k ? 'bg-white text-[#17191E] shadow-xs' : 'text-[#555D70] hover:text-[#17191E]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab !== 'reset' ? (
              <form
                className="space-y-3.5"
                onSubmit={async e => {
                  e.preventDefault();
                  setBusy(true);
                  try {
                    if (tab === 'login') await login(username, password);
                    else await register(username, password, email);
                    setPassword('');
                  } catch (err) {
                    notify((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#374151]">Username</label>
                  <input
                    className="kin-input"
                    placeholder="e.g. asha (3–20 lowercase, digits, _)"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>

                {tab === 'register' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#374151]">
                      Email <span className="font-normal text-[#6B7280]">(optional, for verification)</span>
                    </label>
                    <input
                      className="kin-input"
                      type="email"
                      placeholder="you@studio.dev"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      autoComplete="email"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#374151]">Password</label>
                  <input
                    className="kin-input"
                    type="password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                    required
                  />
                </div>

                <button type="submit" disabled={busy} className="kin-btn-primary w-full py-2.5">
                  <Lock className="h-3.5 w-3.5" />
                  {tab === 'login' ? 'Sign In to Workspace' : 'Create Account & Enter'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    className="kin-input"
                    placeholder="Username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                  />
                  <button
                    type="button"
                    className="kin-btn shrink-0"
                    onClick={async () => {
                      try {
                        const r = await api<{ devCode?: string; message: string }>('/auth/reset/request', 'POST', { username });
                        setDevCode(r.devCode || null);
                        notify(r.devCode ? `Dev reset code: ${r.devCode}` : r.message);
                      } catch (err) {
                        notify((err as Error).message);
                      }
                    }}
                  >
                    Get Code
                  </button>
                </div>
                {devCode && (
                  <div className="rounded-md bg-[#5267FF]/10 px-3 py-2 font-mono text-xs text-[#5267FF]">
                    Local dev reset code: <strong>{devCode}</strong>
                  </div>
                )}
                <input
                  className="kin-input"
                  placeholder="Reset code"
                  value={resetCode}
                  onChange={e => setResetCode(e.target.value)}
                />
                <input
                  className="kin-input"
                  type="password"
                  placeholder="New password (8+ characters)"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="kin-btn-primary w-full py-2.5"
                  onClick={async () => {
                    try {
                      await api('/auth/reset/confirm', 'POST', { username, code: resetCode, password });
                      notify('Password reset! All old sessions were revoked. Please sign in.');
                      setTab('login');
                      setPassword('');
                    } catch (err) {
                      notify((err as Error).message);
                    }
                  }}
                >
                  Confirm Password Reset
                </button>
              </div>
            )}

            <div className="border-t border-[#E4E7EE] pt-4 space-y-2 text-xs text-[#555D70]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Every protected route verifies revocable session &amp; group membership.</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#5267FF] shrink-0" />
                <span>Try creating two accounts in two tabs or matching 3 users into a Pod.</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#17191E] shrink-0" />
                <span>All 49 end-to-end checks verified on Node 22.</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
