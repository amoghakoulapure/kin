import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Users,
  XCircle,
} from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api, DossierEntry } from '../../lib/kinApi';

interface SimPodsDossierViewProps {
  onOpenBoard: () => void;
}

export const SimPodsDossierView: React.FC<SimPodsDossierViewProps> = ({ onOpenBoard }) => {
  const {
    scenarios,
    attempts,
    pods,
    podQueued,
    podQueueSize,
    dossier,
    selectGroup,
    refreshAll,
    refreshWork,
    notify,
  } = useKin();

  const [selectedId, setSelectedId] = useState('KIN-142');
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(false);

  const [podTrack, setPodTrack] = useState('fullstack');
  const [podLevel, setPodLevel] = useState('intermediate');
  const [recruiterView, setRecruiterView] = useState<{ userName: string; entries: DossierEntry[] } | null>(null);

  const activeScenario = scenarios.find(s => s.id === selectedId) || scenarios[0];

  useEffect(() => {
    if (activeScenario && !code) {
      setCode(activeScenario.starterCode);
    }
  }, [activeScenario, code]);

  return (
    <div className="space-y-8">
      {/* === 1. WORK SIM (KIN-142 & Isolated Sandbox — IMPROVE Steps 7 & 8) === */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-[#17191E]">
              <Terminal className="h-5 w-5 text-[#5267FF]" /> Work Sim &amp; Isolated Sandbox
            </h1>
            <p className="text-xs text-[#555D70]">
              Submissions run in an isolated child process (64 MB RAM cap, 1.5s timeout, no network or host access). Passing mints verified evidence in your Dossier.
            </p>
          </div>
          {scenarios.length > 0 && (
            <select
              className="kin-input !w-auto font-mono text-xs"
              value={activeScenario?.id || ''}
              onChange={e => {
                setSelectedId(e.target.value);
                const next = scenarios.find(s => s.id === e.target.value);
                if (next) setCode(next.starterCode);
              }}
            >
              {scenarios.map(s => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {activeScenario && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Scenario Brief & Tests */}
            <div className="kin-card p-4 space-y-3 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="kin-badge bg-[#5267FF]/10 text-[#5267FF]">{activeScenario.id}</span>
                <span className="font-mono text-xs text-[#6B7280]">{activeScenario.role}</span>
              </div>
              <h2 className="text-base font-semibold text-[#17191E]">{activeScenario.title}</h2>
              <p className="text-sm leading-relaxed text-[#374151]">{activeScenario.brief}</p>

              <div className="space-y-1.5 border-t border-[#E4E7EE] pt-3">
                <div className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">
                  Public Test Cases (+ {activeScenario.hiddenTestCount} hidden)
                </div>
                {activeScenario.publicTests.map((t, i) => (
                  <div key={i} className="rounded-md bg-[#F6F7FA] px-2.5 py-1.5 font-mono text-[11px] text-[#374151]">
                    <div>{t.name}</div>
                    <div className="text-[#5267FF]">
                      {activeScenario.fnName}({t.args.map(a => JSON.stringify(a)).join(', ')}) → {JSON.stringify(t.expected)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Sandbox Code Editor & Attempt Results */}
            <div className="kin-card p-4 space-y-3 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-xs text-[#374151]">
                  <Code2 className="h-4 w-4 text-[#5267FF]" /> submission.js
                </span>
                <button
                  type="button"
                  disabled={running}
                  className="kin-btn-primary !py-1.5 text-xs"
                  onClick={async () => {
                    setRunning(true);
                    try {
                      const out = await api<{ feedback: string }>(`/sim/scenarios/${activeScenario.id}/attempt`, 'POST', { code });
                      await refreshWork();
                      notify(out.feedback);
                    } catch (err) {
                      notify((err as Error).message);
                    } finally {
                      setRunning(false);
                    }
                  }}
                >
                  <Play className="h-3.5 w-3.5" /> {running ? 'Running Sandbox…' : 'Run Shift Tests'}
                </button>
              </div>

              <textarea
                className="kin-input font-mono text-xs leading-relaxed min-h-[168px] bg-[#17191E] text-[#F3F4F6] border-[#2D313D]"
                value={code}
                onChange={e => setCode(e.target.value)}
                spellCheck={false}
              />

              {attempts.length > 0 && (
                <div className="space-y-2 border-t border-[#E4E7EE] pt-3">
                  <div className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">Recent Attempts</div>
                  {attempts.slice(0, 3).map(a => (
                    <div
                      key={a.id}
                      className={`rounded-lg border p-3 text-xs ${
                        a.passed ? 'border-emerald-200 bg-emerald-50/70' : 'border-rose-200 bg-rose-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono font-semibold">
                        <span>{a.scenarioId}</span>
                        <span className={a.passed ? 'text-emerald-700' : 'text-rose-700'}>
                          {a.passed ? `PASSED · ${a.score}%` : `FAILED · ${a.score}%`}
                        </span>
                      </div>
                      <p className="mt-1 text-[#17191E]">{a.feedback}</p>
                      {a.results.length > 0 && (
                        <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                          {a.results.map((r, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 text-[11px]">
                              {r.pass ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                              )}
                              <span className="truncate">
                                {r.hidden ? '[Hidden] ' : ''}
                                {r.name}: {r.message}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* === 2. PODS MATCHING (3 Strangers -> Shared Board — IMPROVE Step 10) === */}
      <section className="space-y-4 border-t border-[#E4E7EE] pt-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#17191E]">
            <Users className="h-5 w-5 text-[#5267FF]" /> Pods Matching (3-Person Squads)
          </h2>
          <p className="text-xs text-[#555D70]">
            Complete a track skill check to join the pool ({podQueueSize}/3 currently queued). Once three learners match, Kin creates a shared Pod group and starter milestone ticket automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="kin-card p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151]">Track</label>
                <select className="kin-input" value={podTrack} onChange={e => setPodTrack(e.target.value)}>
                  <option value="fullstack">Full-Stack</option>
                  <option value="backend">Backend &amp; Security</option>
                  <option value="agents">Agents &amp; Small Models</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#374151]">Experience Level</label>
                <select className="kin-input" value={podLevel} onChange={e => setPodLevel(e.target.value)}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              className="kin-btn-primary w-full"
              onClick={async () => {
                try {
                  const r = await api<{ matched: boolean }>('/work/pods/join', 'POST', {
                    track: podTrack,
                    level: podLevel,
                    skillScore: 90,
                  });
                  await refreshAll();
                  notify(r.matched ? 'Pod matched! Shared board & chat created.' : 'Joined matching queue — waiting for 3 learners');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              {podQueued ? `In Queue (${podQueueSize}/3) — Waiting for Trio` : 'Pass Skill Check & Join Pod Queue'}
            </button>
          </div>

          <div className="kin-card p-4 space-y-2.5">
            <div className="font-mono text-xs font-semibold uppercase text-[#6B7280]">Your Active Pods ({pods.length})</div>
            {pods.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No pods matched yet.</p>
            ) : (
              pods.map(p => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-[#E4E7EE] bg-[#FAFBFD] p-3">
                  <div>
                    <div className="text-sm font-semibold text-[#17191E]">{p.name}</div>
                    <div className="font-mono text-xs text-[#555D70]">{p.members.map(m => '@' + m.name).join(' · ')}</div>
                  </div>
                  <button
                    type="button"
                    className="kin-btn text-xs !py-1.5"
                    onClick={() => {
                      selectGroup(p.groupId);
                      onOpenBoard();
                    }}
                  >
                    Open Pod Board →
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* === 3. EVIDENCE-BACKED DOSSIER (Student-Controlled Sharing — IMPROVE Step 9) === */}
      <section className="space-y-4 border-t border-[#E4E7EE] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#17191E]">
              <Award className="h-5 w-5 text-[#5267FF]" /> Verified Dossier &amp; Recruiter Sharing
            </h2>
            <p className="text-xs text-[#555D70]">
              Every verified score stores its underlying evidence and starts <strong>Private</strong>. A recruiter using your share link sees strictly what you toggle to Shared.
            </p>
          </div>

          {dossier && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="kin-btn-ghost text-xs"
                onClick={() => {
                  const link = `${window.location.origin}/api/dossier/public/${dossier.shareToken}`;
                  navigator.clipboard.writeText(link).catch(() => {});
                  notify('Copied public recruiter dossier API URL');
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy Share Link
              </button>
              <button
                type="button"
                className="kin-btn-primary text-xs"
                onClick={async () => {
                  const pub = await api<{ userName: string; entries: DossierEntry[] }>(`/dossier/public/${dossier.shareToken}`);
                  setRecruiterView(pub);
                }}
              >
                <Eye className="h-3.5 w-3.5" /> Preview Recruiter View
              </button>
              <button
                type="button"
                className="kin-btn-ghost text-xs"
                onClick={async () => {
                  await api('/dossier/share/rotate', 'POST');
                  await refreshWork();
                  setRecruiterView(null);
                  notify('Rotated recruiter share token');
                }}
                title="Rotate share link"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {dossier && (
          <div className="space-y-3">
            {dossier.entries.length === 0 ? (
              <div className="kin-card p-6 text-sm text-[#555D70]">
                No verified evidence recorded yet. Pass the <strong>KIN-142</strong> shift above, close a Kanban ticket, or complete an accepted Sprint to earn verified Dossier items.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {dossier.entries.map(e => (
                  <div key={e.id} className="kin-card p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="kin-badge bg-[#F1F3F8] uppercase text-[#374151]">{e.source}</span>
                        <span className="font-mono text-xs font-bold text-emerald-700">{e.score}%</span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#17191E]">{e.title}</h3>
                      <p className="text-xs text-[#555D70]">{e.summary}</p>
                    </div>
                    <button
                      type="button"
                      className={e.shared ? 'kin-btn-primary shrink-0 !py-1.5 text-xs' : 'kin-btn-ghost shrink-0 !py-1.5 text-xs'}
                      onClick={async () => {
                        await api(`/dossier/entries/${e.id}`, 'PATCH', { shared: !e.shared });
                        await refreshWork();
                        if (recruiterView) {
                          const pub = await api<{ userName: string; entries: DossierEntry[] }>(`/dossier/public/${dossier.shareToken}`);
                          setRecruiterView(pub);
                        }
                      }}
                    >
                      {e.shared ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {e.shared ? 'Shared' : 'Private'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {recruiterView && (
              <div className="rounded-xl border border-[#5267FF]/40 bg-[#17191E] p-4 text-white space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#8290FF]">
                    <ShieldCheck className="h-4 w-4" /> Public Recruiter View · @{recruiterView.userName}
                  </span>
                  <span className="font-mono text-xs text-white/70">
                    {recruiterView.entries.length} item(s) visible
                  </span>
                </div>
                {recruiterView.entries.length === 0 ? (
                  <p className="text-xs text-white/75">
                    Nothing is shared yet. Toggle any Dossier card above to <strong>Shared</strong> to expose it here.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs text-white/90">
                    {recruiterView.entries.map(x => (
                      <li key={x.id}>
                        • <strong>{x.title}</strong> ({x.score}%) — {x.summary}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
