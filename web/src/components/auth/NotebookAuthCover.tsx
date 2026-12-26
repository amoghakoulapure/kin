import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api, BillingConfig } from '../../lib/kinApi';
import { EditorialIllustration } from '../EditorialIllustration';
import { KinBrand } from '../KinBrand';

interface NotebookAuthCoverProps {
  config: BillingConfig;
  onEnterClientPortal: (accessId: string, passcode?: string, displayName?: string) => Promise<void>;
  onOpenFolio: () => void;
  onIssuedKey?: (authKey: string) => void;
}

export const NotebookAuthCover: React.FC<NotebookAuthCoverProps> = ({
  config,
  onEnterClientPortal,
  onOpenFolio,
  onIssuedKey,
}) => {
  const {
    login,
    loginWithKey,
    registerWithKey,
    signInWithSupabase,
    signUpWithSupabase,
    signInWithSupabaseMagicLink,
    signInWithSupabaseGoogle,
    continueWithGoogle,
    recoverAuthKey,
    supabaseReady,
    notify,
    offlinePreview,
  } = useKin();

  // Top-level cover entry mode: Team / Creator vs. Client Guest Access
  const [coverMode, setCoverMode] = useState<'team' | 'client'>('team');
  const [teamSub, setTeamSub] = useState<'supabase' | 'signin' | 'claim'>('supabase');
  const [sbMode, setSbMode] = useState<'signin' | 'signup' | 'magic'>('signin');
  const [sbEmail, setSbEmail] = useState('');
  const [sbPassword, setSbPassword] = useState('');
  const [sbUsername, setSbUsername] = useState('');
  const [useLegacyPw, setUseLegacyPw] = useState(false);

  // Team Sign-In fields
  const [username, setUsername] = useState('');
  const [authKey, setAuthKey] = useState('');
  const [legacyPw, setLegacyPw] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);

  // Onboarding (Claim Username) fields
  const [claimUser, setClaimUser] = useState('');
  const [availability, setAvailability] = useState<{ formatOk: boolean; available: boolean } | null>(null);
  const [claimEmail, setClaimEmail] = useState('');
  const [claimBackupPw, setClaimBackupPw] = useState('');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);

  // Google OAuth quick modal
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');

  // Emergency Recovery ("Lost / Missing Auth Key?") modal — never displays backup pw on main login screen
  const [showRecovery, setShowRecovery] = useState(false);
  const [recUser, setRecUser] = useState('');
  const [recEmail, setRecEmail] = useState('');
  const [recBackupPw, setRecBackupPw] = useState('');

  // Client Guest Access fields
  const [clientProjectId, setClientProjectId] = useState('');
  const [clientPasscode, setClientPasscode] = useState('');
  const [clientName, setClientName] = useState('');

  // Live username availability check during onboarding
  useEffect(() => {
    const clean = claimUser.trim().toLowerCase();
    if (!clean) {
      setAvailability(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await api<{ formatOk: boolean; available: boolean }>(
          `/auth/available?username=${encodeURIComponent(clean)}`
        );
        setAvailability(res);
      } catch {
        setAvailability(null);
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [claimUser]);

  const keyValidFormat = authKey.trim().startsWith('kin_key_') && authKey.trim().length >= 20;

  const downloadKeyFile = (u: string, key: string) => {
    const blob = new Blob(
      [
        `${config.appName} AUTH KEY CARD\n`,
        `Username: @${u}\n`,
        `Auth Key: ${key}\n`,
        `Generated: ${new Date().toISOString()}\n`,
        `Keep this key safe. You can rotate it anytime in Account & Security.\n`,
      ],
      { type: 'text/plain' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.appName.toLowerCase()}-${u}-auth-key.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#17191E]">
      {/* Minimalist Top Bar */}
      <header className="border-b border-[#E5E2D9] bg-[#F7F6F2]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <KinBrand variant="icon" className="h-8 w-8 rounded-lg" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-base text-[#17191E]">{config.appName}</span>
                <span className="rounded-full border border-[#17191E]/15 bg-white px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#555D70]">
                  Tactile Notebook &amp; Sprint OS
                </span>
              </div>
            </div>
          </div>
          <button type="button" onClick={onOpenFolio} className="kin-btn-ghost text-xs">
            <BookOpen className="h-3.5 w-3.5 text-[#5267FF]" />
            3D Folio Edition
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-14">
        {/* Left: Editorial Line-Art Illustration + Product Story */}
        <section className="space-y-6 lg:col-span-6">
          <div className="space-y-2.5">
            <h1 className="text-3xl font-bold tracking-tight text-[#17191E] sm:text-4xl">
              {config.appName}: your team&apos;s open notebook for sprints, agents &amp; clients.
            </h1>
            <p className="text-[15px] leading-relaxed text-[#4B5263]">{config.tagline}</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#17191E]/12 bg-[#F7F6F2] p-3">
            <EditorialIllustration className="mx-auto w-full max-w-[490px]" />
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            {[
              ['List · Board · Gantt', 'ClickUp, Notion & Jira workflows'],
              ['Auth Key + Google', 'Scoped keys & emergency recovery'],
              ['Client Portals', 'Read-only progress, calls & requests'],
            ].map(([h, d]) => (
              <div key={h} className="rounded-xl border border-[#E5E2D9] bg-[#FFFEFB] p-3">
                <div className="font-semibold text-[#17191E]">{h}</div>
                <div className="mt-0.5 text-[11px] text-[#6B7280]">{d}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Embossed Notebook Access Cover with Pinned Index Card Tabs */}
        <section className="lg:col-span-6">
          <div className="notebook-sheet relative overflow-hidden">
            {/* Spiral binding spine stripe on left */}
            <div className="notebook-binding pointer-events-none absolute inset-y-0 left-0 w-4 opacity-75" />

            <div className="pl-7 pr-5 py-6 sm:pl-9 sm:pr-7 sm:py-7 space-y-5">
              {/* Two Entry Mode Index Tabs */}
              <div className="flex gap-2 border-b border-[#E5E2D9]">
                <button
                  type="button"
                  onClick={() => setCoverMode('team')}
                  className={`tactile-tab flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold ${
                    coverMode === 'team' ? 'tactile-tab-active text-[#5267FF]' : 'text-[#555D70]'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Team / Creator Login
                </button>
                <button
                  type="button"
                  onClick={() => setCoverMode('client')}
                  className={`tactile-tab flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold ${
                    coverMode === 'client' ? 'tactile-tab-active text-emerald-700' : 'text-[#555D70]'
                  }`}
                >
                  <Briefcase className="h-3.5 w-3.5" />
                  Have a Client Project ID?
                </button>
              </div>

              {offlinePreview && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Start backend services with <code className="font-mono font-semibold">node run-all.js</code> on port 8080.
                </div>
              )}

              {/* === MODE 1: TEAM / CREATOR LOGIN === */}
              {coverMode === 'team' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg bg-[#F1EFE8] p-1 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setTeamSub('supabase')}
                        className={`rounded-md px-2.5 py-1 transition ${
                          teamSub === 'supabase' ? 'bg-white text-[#17191E] shadow-xs' : 'text-[#555D70]'
                        }`}
                      >
                        Supabase Auth
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamSub('signin')}
                        className={`rounded-md px-2.5 py-1 transition ${
                          teamSub === 'signin' ? 'bg-white text-[#17191E] shadow-xs' : 'text-[#555D70]'
                        }`}
                      >
                        Auth Key
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamSub('claim')}
                        className={`rounded-md px-2.5 py-1 transition ${
                          teamSub === 'claim' ? 'bg-white text-[#17191E] shadow-xs' : 'text-[#555D70]'
                        }`}
                      >
                        Claim Key
                      </button>
                    </div>

                    {teamSub === 'signin' && (
                      <button
                        type="button"
                        onClick={() => setUseLegacyPw(v => !v)}
                        className="font-mono text-[10.5px] text-[#5267FF] hover:underline"
                      >
                        {useLegacyPw ? 'Use Auth Key' : 'Use Password'}
                      </button>
                    )}
                  </div>

                  {/* Supabase Auth (Email + Password, Sign Up, Magic Link, Google OAuth) */}
                  {teamSub === 'supabase' ? (
                    <form
                      className="space-y-3"
                      onSubmit={async e => {
                        e.preventDefault();
                        setBusy(true);
                        try {
                          if (sbMode === 'magic') {
                            await signInWithSupabaseMagicLink(sbEmail);
                          } else if (sbMode === 'signup') {
                            await signUpWithSupabase(sbEmail, sbPassword, sbUsername);
                          } else {
                            await signInWithSupabase(sbEmail, sbPassword);
                          }
                        } catch (err) {
                          notify((err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex gap-1.5">
                          {(
                            [
                              ['signin', 'Sign In'],
                              ['signup', 'Sign Up'],
                              ['magic', 'Magic Link'],
                            ] as const
                          ).map(([k, label]) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setSbMode(k)}
                              className={`rounded px-2 py-0.5 font-mono text-[10.5px] ${
                                sbMode === k ? 'bg-[#5267FF]/12 font-semibold text-[#5267FF]' : 'text-[#6B7280] hover:text-[#17191E]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <span className={`font-mono text-[10px] ${supabaseReady ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {supabaseReady ? '● Supabase Ready' : 'Connecting…'}
                        </span>
                      </div>

                      {sbMode === 'signup' && (
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#374151]">Username (Profile)</label>
                          <input
                            className="kin-input"
                            placeholder="e.g. akoulapure"
                            value={sbUsername}
                            onChange={e => setSbUsername(e.target.value)}
                          />
                        </div>
                      )}

                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#374151]">Email</label>
                        <input
                          className="kin-input"
                          type="email"
                          placeholder="you@domain.com"
                          value={sbEmail}
                          onChange={e => setSbEmail(e.target.value)}
                          autoComplete="email"
                          required
                        />
                      </div>

                      {sbMode !== 'magic' && (
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#374151]">Password</label>
                          <input
                            className="kin-input"
                            type="password"
                            placeholder="At least 8 characters"
                            value={sbPassword}
                            onChange={e => setSbPassword(e.target.value)}
                            autoComplete={sbMode === 'signin' ? 'current-password' : 'new-password'}
                            required
                          />
                        </div>
                      )}

                      <button type="submit" disabled={busy || !supabaseReady} className="kin-btn-primary w-full py-2.5">
                        <Lock className="h-3.5 w-3.5" />
                        {sbMode === 'magic'
                          ? 'Send Supabase Magic Link'
                          : sbMode === 'signup'
                            ? 'Create Supabase Account'
                            : 'Sign In with Supabase'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>

                      <div className="relative py-1 text-center">
                        <span className="absolute inset-x-0 top-1/2 h-px bg-[#E5E2D9]" />
                        <span className="relative bg-[#FFFEFB] px-2 font-mono text-[10px] uppercase text-[#9CA3AF]">or</span>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          if (supabaseReady) {
                            try {
                              await signInWithSupabaseGoogle();
                              return;
                            } catch {
                              // Fall back to local Google linking modal if Google provider isn't toggled on in Supabase yet
                            }
                          }
                          setShowGoogleModal(true);
                        }}
                        className="kin-btn-ghost w-full py-2 text-xs font-semibold"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                        </svg>
                        Continue with Google (Supabase OAuth)
                      </button>
                    </form>
                  ) : teamSub === 'signin' ? (
                    <form
                      className="space-y-3.5"
                      onSubmit={async e => {
                        e.preventDefault();
                        setBusy(true);
                        try {
                          if (useLegacyPw) await login(username, legacyPw);
                          else await loginWithKey(username, authKey);
                        } catch (err) {
                          notify((err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#374151]">Unique Username</label>
                        <input
                          className="kin-input"
                          placeholder="e.g. asha"
                          value={username}
                          onChange={e => setUsername(e.target.value)}
                          autoComplete="username"
                          required
                        />
                      </div>

                      {!useLegacyPw ? (
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <label className="text-xs font-medium text-[#374151]">Auth Key</label>
                            {authKey.trim().length > 0 && (
                              <span
                                className={`font-mono text-[10px] ${
                                  keyValidFormat ? 'text-emerald-600' : 'text-amber-600'
                                }`}
                              >
                                {keyValidFormat ? '✓ Valid key format' : 'Starts with kin_key_…'}
                              </span>
                            )}
                          </div>
                          <div className="relative flex gap-1.5">
                            <div className="relative flex-1">
                              <input
                                className="kin-input pr-9 font-mono text-xs"
                                type={showKey ? 'text' : 'password'}
                                placeholder="kin_key_••••••••••••••••"
                                value={authKey}
                                onChange={e => setAuthKey(e.target.value)}
                                required
                              />
                              <button
                                type="button"
                                onClick={() => setShowKey(v => !v)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#17191E]"
                                aria-label="Toggle Auth Key visibility"
                              >
                                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                            <button
                              type="button"
                              className="kin-btn-ghost shrink-0 !px-2.5 text-xs"
                              title="One-click paste Auth Key"
                              onClick={async () => {
                                try {
                                  const clip = await navigator.clipboard.readText();
                                  if (clip) setAuthKey(clip.trim());
                                } catch {
                                  notify('Paste directly into the Auth Key field');
                                }
                              }}
                            >
                              <ClipboardPaste className="h-3.5 w-3.5" /> Paste
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#374151]">Password</label>
                          <input
                            className="kin-input"
                            type="password"
                            placeholder="Your password (8+ chars)"
                            value={legacyPw}
                            onChange={e => setLegacyPw(e.target.value)}
                            required
                          />
                        </div>
                      )}

                      <button type="submit" disabled={busy} className="kin-btn-primary w-full py-2.5 active:translate-y-px">
                        <Lock className="h-3.5 w-3.5" />
                        Open {config.appName} Notebook
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>

                      {/* Google OAuth Button */}
                      <div className="relative py-1 text-center">
                        <span className="absolute inset-x-0 top-1/2 h-px bg-[#E5E2D9]" />
                        <span className="relative bg-[#FFFEFB] px-2 font-mono text-[10px] uppercase text-[#9CA3AF]">or</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowGoogleModal(true)}
                        className="kin-btn-ghost w-full py-2 text-xs font-semibold"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                        </svg>
                        Continue with Google
                      </button>

                      {/* Emergency Recovery link — Backup Password stays strictly off the main login form */}
                      <div className="pt-1 text-center">
                        <button
                          type="button"
                          onClick={() => setShowRecovery(true)}
                          className="text-xs text-[#6B7280] hover:text-[#17191E] hover:underline"
                        >
                          Lost / Missing Auth Key? Emergency Recovery →
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* Onboarding: Claim Unique Username + Receive Generated Auth Key */
                    <form
                      className="space-y-3"
                      onSubmit={async e => {
                        e.preventDefault();
                        setBusy(true);
                        try {
                          const { authKey: key } = await registerWithKey(claimUser, {
                            email: claimEmail,
                            backupPassword: claimBackupPw,
                          });
                          setGeneratedKey(key);
                          onIssuedKey?.(key);
                        } catch (err) {
                          notify((err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-xs font-medium text-[#374151]">Claim Unique Username</label>
                          {availability && (
                            <span
                              className={`font-mono text-[10.5px] ${
                                availability.available ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {!availability.formatOk
                                ? '3–20 lowercase, digits, _'
                                : availability.available
                                  ? '✓ Available'
                                  : 'Already claimed'}
                            </span>
                          )}
                        </div>
                        <input
                          className="kin-input"
                          placeholder="e.g. maya_dev"
                          value={claimUser}
                          onChange={e => setClaimUser(e.target.value)}
                          required
                        />
                      </div>

                      <div className="rounded-lg border border-[#E5E2D9] bg-[#F7F6F2] p-3 space-y-2">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                          Optional Emergency Recovery Setup
                        </div>
                        <input
                          className="kin-input !py-1.5 !text-xs"
                          type="email"
                          placeholder="Recovery email (optional)"
                          value={claimEmail}
                          onChange={e => setClaimEmail(e.target.value)}
                        />
                        <input
                          className="kin-input !py-1.5 !text-xs"
                          type="password"
                          placeholder="Backup password (8+ chars, optional)"
                          value={claimBackupPw}
                          onChange={e => setClaimBackupPw(e.target.value)}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={busy || (availability !== null && !availability.available)}
                        className="kin-btn-primary w-full py-2.5"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Claim Username &amp; Generate Auth Key
                      </button>

                      {generatedKey && (
                        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 space-y-2 text-xs">
                          <div className="font-semibold text-emerald-900">Your Generated Auth Key (Save Now):</div>
                          <code className="block break-all rounded bg-white p-2 font-mono text-[11px] text-[#17191E]">
                            {generatedKey}
                          </code>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              className="kin-btn-ghost flex-1 !py-1 text-xs"
                              onClick={() => {
                                navigator.clipboard.writeText(generatedKey).catch(() => {});
                                notify('Auth Key copied');
                              }}
                            >
                              <Copy className="h-3.5 w-3.5" /> Copy Key
                            </button>
                            <button
                              type="button"
                              className="kin-btn flex-1 !py-1 text-xs"
                              onClick={() => downloadKeyFile(claimUser, generatedKey)}
                            >
                              <Download className="h-3.5 w-3.5" /> Download
                            </button>
                          </div>
                        </div>
                      )}
                    </form>
                  )}
                </div>
              )}

              {/* === MODE 2: CLIENT GUEST ACCESS TAB === */}
              {coverMode === 'client' && (
                <form
                  className="space-y-3.5"
                  onSubmit={async e => {
                    e.preventDefault();
                    setBusy(true);
                    try {
                      await onEnterClientPortal(clientProjectId, clientPasscode, clientName);
                    } catch (err) {
                      notify((err as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                    Enter your <strong>Client Project ID</strong> (e.g. <code className="font-mono">PRJ-A1B2-C3D4</code>) to view live milestones, join team calls, and submit feature requests — no Auth Key or team account needed.
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#374151]">Client Project ID</label>
                    <input
                      className="kin-input font-mono uppercase"
                      placeholder="PRJ-XXXX-XXXX"
                      value={clientProjectId}
                      onChange={e => setClientProjectId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#374151]">Your Name (Optional)</label>
                      <input
                        className="kin-input"
                        placeholder="e.g. Priya (Client)"
                        value={clientName}
                        onChange={e => setClientName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#374151]">Passcode (If Set)</label>
                      <input
                        className="kin-input"
                        type="password"
                        placeholder="Optional passcode"
                        value={clientPasscode}
                        onChange={e => setClientPasscode(e.target.value)}
                      />
                    </div>
                  </div>
                  <button type="submit" disabled={busy} className="kin-btn w-full !bg-emerald-700 !border-emerald-700 py-2.5">
                    <UserCheck className="h-4 w-4" />
                    Open Client Project Portal
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Google OAuth Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs" onClick={() => setShowGoogleModal(false)}>
          <form
            className="notebook-sheet w-full max-w-md p-6 space-y-4"
            onClick={e => e.stopPropagation()}
            onSubmit={async e => {
              e.preventDefault();
              try {
                const res = await continueWithGoogle(googleEmail);
                if (res.authKey) onIssuedKey?.(res.authKey);
                setShowGoogleModal(false);
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Continue with Google</h2>
              <button type="button" onClick={() => setShowGoogleModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <p className="text-xs text-[#555D70]">
              Sign in or link your Google account seamlessly. In production with <code className="font-mono">GOOGLE_CLIENT_ID</code> set, Google ID tokens are verified server-side.
            </p>
            <input
              className="kin-input"
              type="email"
              placeholder="name@gmail.com"
              value={googleEmail}
              onChange={e => setGoogleEmail(e.target.value)}
              required
            />
            <button type="submit" className="kin-btn-primary w-full">
              <Check className="h-4 w-4" /> Authorize Google Account
            </button>
          </form>
        </div>
      )}

      {/* Emergency Recovery Modal ("Lost / Missing Auth Key?") */}
      {showRecovery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs" onClick={() => setShowRecovery(false)}>
          <form
            className="notebook-sheet w-full max-w-md p-6 space-y-3.5"
            onClick={e => e.stopPropagation()}
            onSubmit={async e => {
              e.preventDefault();
              try {
                const newKey = await recoverAuthKey(recUser, recEmail, recBackupPw);
                onIssuedKey?.(newKey);
                setShowRecovery(false);
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#17191E]">
                <ShieldAlert className="h-4 w-4 text-rose-600" /> Emergency Auth Key Recovery
              </h2>
              <button type="button" onClick={() => setShowRecovery(false)}><X className="h-4 w-4" /></button>
            </div>
            <p className="text-xs text-[#555D70]">
              Verify your Username, Recovery Email, and Backup Password to revoke lost keys and issue a fresh Auth Key.
            </p>
            <input className="kin-input" placeholder="Unique Username" value={recUser} onChange={e => setRecUser(e.target.value)} required />
            <input className="kin-input" type="email" placeholder="Recovery Email" value={recEmail} onChange={e => setRecEmail(e.target.value)} required />
            <input className="kin-input" type="password" placeholder="Backup Password" value={recBackupPw} onChange={e => setRecBackupPw(e.target.value)} required />
            <button type="submit" className="kin-btn-primary w-full">
              Rotate &amp; Issue New Auth Key
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
