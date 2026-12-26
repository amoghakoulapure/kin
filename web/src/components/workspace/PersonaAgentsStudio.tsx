import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Bot, CheckCircle2, Code2, Hash, Power, Shield, Terminal } from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api } from '../../lib/kinApi';

interface PersonaDef {
  key: string;
  name: string;
  aliases: string[];
  prefixes: string[];
  title: string;
  badge: string;
  color: string;
  commands: string[];
  prompt: string;
}

interface PersonaPayload {
  masterPrompt: string;
  defs: PersonaDef[];
  enabled: Record<string, boolean>;
  channelBindings: Record<string, string>;
  stats: { openTasks: number; checkedIn: number; faqCount: number; modLogCount: number; pilotNotes: number };
  tasks: { id: number; title: string; assignee: string; due: string; done: boolean }[];
  attendance: { name: string; status: string; streak: number }[];
  modLog: { user: string; action: string; reason: string; at: number }[];
}

export const PersonaAgentsStudio: React.FC = () => {
  const { user, activeGroup, notify } = useKin();
  const [data, setData] = useState<PersonaPayload | null>(null);
  const [showMasterPrompt, setShowMasterPrompt] = useState(false);
  const [expandedPrompt, setExpandedPrompt] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeGroup) return;
    try {
      const out = await api<PersonaPayload>(`/agents/group/${activeGroup.id}/personas`);
      setData(out);
    } catch {
      // ignore if group unavailable
    }
  }, [activeGroup]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onSse = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type?: string; message?: { bot?: boolean } }>).detail;
      if (detail?.type === 'message' && detail.message?.bot) load();
    };
    window.addEventListener('kin:sse', onSse);
    return () => window.removeEventListener('kin:sse', onSse);
  }, [load]);

  if (!activeGroup || !user || !data) return null;
  const isOwner = activeGroup.owner === user.id;

  const toggleOne = async (key: string) => {
    try {
      await api(`/agents/group/${activeGroup.id}/personas/toggle`, 'POST', { key });
      await load();
      notify(`Updated @${key} status`);
    } catch (err) {
      notify((err as Error).message);
    }
  };

  const toggleAll = async (all: boolean) => {
    try {
      await api(`/agents/group/${activeGroup.id}/personas/toggle`, 'POST', { all });
      await load();
      notify(all ? 'Enabled all 6 zero-API agents' : 'Paused all persona agents');
    } catch (err) {
      notify((err as Error).message);
    }
  };

  const bindChannel = async (channelId: string, personaKey: string) => {
    try {
      await api(`/agents/group/${activeGroup.id}/personas/bind`, 'POST', { channelId, personaKey: personaKey || null });
      await load();
      notify(personaKey ? `Bound channel to @${personaKey}` : 'Cleared channel persona binding');
    } catch (err) {
      notify((err as Error).message);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#17191E]">
            <Bot className="h-5 w-5 text-[#5267FF]" /> Zero-API Multi-Agent Router (6 Built-In Personas)
          </h2>
          <p className="text-xs text-[#555D70]">
            100% local JSON state, zero external API keys. Trigger via <code className="font-mono">@Name</code>,{' '}
            <code className="font-mono">!prefix</code>, or bind a channel directly below.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setShowMasterPrompt(v => !v)} className="kin-btn-ghost !py-1.5 text-xs">
            <Code2 className="h-3.5 w-3.5 text-[#5267FF]" />
            {showMasterPrompt ? 'Hide Master Prompt' : 'Master Prompt'}
          </button>
          {isOwner && (
            <button type="button" onClick={() => toggleAll(true)} className="kin-btn-primary !py-1.5 text-xs">
              <Power className="h-3.5 w-3.5" /> Enable All 6
            </button>
          )}
        </div>
      </div>

      {showMasterPrompt && (
        <pre className="overflow-x-auto rounded-xl border border-[#2D313D] bg-[#17191E] p-4 font-mono text-[11px] leading-relaxed text-[#E5E7EB]">
          {data.masterPrompt}
        </pre>
      )}

      {/* 6 Persona Agent Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {data.defs.map(def => {
          const active = !!data.enabled[def.key];
          const showingPrompt = expandedPrompt === def.key;
          return (
            <div key={def.key} className="notebook-sheet p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: def.color }}
                      />
                      <span className="font-mono text-sm font-bold text-[#17191E]">@{def.name}</span>
                      <span className="rounded bg-[#F1EFE8] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#555D70]">
                        {def.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#4B5263]">{def.title}</p>
                  </div>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => toggleOne(def.key)}
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                        active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {active ? 'ON' : 'PAUSED'}
                    </button>
                  ) : (
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                      {active ? 'ON' : 'OFF'}
                    </span>
                  )}
                </div>

                {/* Aliases & Prefixes */}
                <div className="flex flex-wrap gap-1 font-mono text-[10px] text-[#5267FF]">
                  {def.prefixes.map(p => (
                    <span key={p} className="rounded bg-[#5267FF]/8 px-1.5 py-0.5">{p}</span>
                  ))}
                  {def.aliases.slice(1, 2).map(a => (
                    <span key={a} className="rounded bg-[#F7F6F2] px-1.5 py-0.5 text-[#555D70]">@{a}</span>
                  ))}
                </div>

                {/* Commands */}
                <div className="space-y-1 rounded-lg bg-[#F7F6F2] p-2.5 text-[11px] font-mono text-[#374151]">
                  {def.commands.slice(0, 4).map(c => (
                    <div key={c} className="truncate">• {c}</div>
                  ))}
                </div>

                {showingPrompt && (
                  <pre className="whitespace-pre-wrap rounded-lg border border-[#E5E2D9] bg-white p-2.5 font-mono text-[10.5px] text-[#374151]">
                    {def.prompt}
                  </pre>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[#EFECE4] pt-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setExpandedPrompt(showingPrompt ? null : def.key)}
                  className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#5267FF] hover:underline"
                >
                  <BookOpen className="h-3 w-3" /> {showingPrompt ? 'Hide Prompt' : 'Micro-Prompt'}
                </button>
                <span className="font-mono text-[10px] text-[#6B7280]">Zero external APIs</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Channel Persona Binding Matrix + Live Local DB State */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="notebook-sheet p-4 space-y-2.5 lg:col-span-5">
          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase text-[#374151]">
            <Hash className="h-3.5 w-3.5 text-[#5267FF]" /> Channel Persona Bindings
          </div>
          <p className="text-xs text-[#6B7280]">
            Bind a channel so members don&apos;t even need to type <code className="font-mono">@Name</code> or <code className="font-mono">!prefix</code> (e.g., bind <code className="font-mono">#attendance → RollCall</code>).
          </p>
          <div className="space-y-2">
            {activeGroup.channels.map(ch => (
              <div key={ch.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] px-3 py-1.5 text-xs">
                <span className="font-mono font-semibold text-[#17191E]">#{ch.name}</span>
                <select
                  disabled={!isOwner}
                  className="kin-input !w-auto !py-1 !text-xs font-mono"
                  value={data.channelBindings[ch.id] || ''}
                  onChange={e => bindChannel(ch.id, e.target.value)}
                >
                  <option value="">No binding (use @Name / !prefix)</option>
                  {data.defs.map(d => (
                    <option key={d.key} value={d.key}>
                      @{d.name} ({d.badge})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Live Local DB Snapshot (Tasky Tasks, RollCall Attendance, Shield Mod-Log) */}
        <div className="notebook-sheet p-4 space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase text-[#374151]">
              <Terminal className="h-3.5 w-3.5 text-[#5267FF]" /> Live Local Agent State (`agents.json`)
            </span>
            <div className="flex flex-wrap gap-2 font-mono text-[10.5px] text-[#555D70]">
              <span>Tasks: <strong>{data.stats.openTasks}</strong></span>
              <span>Checked-in: <strong>{data.stats.checkedIn}</strong></span>
              <span>FAQs: <strong>{data.stats.faqCount}</strong></span>
              <span>Mod-Log: <strong>{data.stats.modLogCount}</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] p-2.5 space-y-1">
              <div className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-[#5267FF]">
                <CheckCircle2 className="h-3 w-3" /> Tasky Open
              </div>
              {data.tasks.filter(t => !t.done).length === 0 ? (
                <p className="text-[11px] text-[#6B7280]">No open tasks.</p>
              ) : (
                data.tasks.filter(t => !t.done).slice(-4).map(t => (
                  <div key={t.id} className="truncate text-[11px]">
                    #{t.id} {t.title} <span className="text-[#6B7280]">({t.due})</span>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] p-2.5 space-y-1">
              <div className="font-mono text-[10px] font-semibold uppercase text-emerald-700">RollCall Board</div>
              {data.attendance.length === 0 ? (
                <p className="text-[11px] text-[#6B7280]">No check-ins yet.</p>
              ) : (
                data.attendance.slice(0, 4).map(a => (
                  <div key={a.name} className="flex justify-between text-[11px]">
                    <span>@{a.name}</span>
                    <span className="font-mono">{a.status} · {a.streak}d</span>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] p-2.5 space-y-1">
              <div className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-amber-700">
                <Shield className="h-3 w-3" /> Shield #mod-log
              </div>
              {data.modLog.length === 0 ? (
                <p className="text-[11px] text-[#6B7280]">All channels clean.</p>
              ) : (
                data.modLog.slice(-3).map((m, i) => (
                  <div key={i} className="truncate text-[11px]">
                    @{m.user}: {m.action}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
