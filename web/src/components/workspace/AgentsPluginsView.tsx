import React, { useState } from 'react';
import { Bot, Copy, Lock, Plug, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api, CatalogItem } from '../../lib/kinApi';
import { PersonaAgentsStudio } from './PersonaAgentsStudio';

interface AgentsPluginsViewProps {
  catalog?: CatalogItem[];
  currencySymbol?: string;
  hasAccess?: (key: string) => boolean;
  onRequestUpgrade?: (item: CatalogItem) => void;
}

export const AgentsPluginsView: React.FC<AgentsPluginsViewProps> = ({
  catalog = [],
  currencySymbol = '₹',
  hasAccess = () => false,
  onRequestUpgrade,
}) => {
  const { user, activeGroup, agents, modelAvailable, plugins, pluginCatalog, refreshGroupModules, notify } = useKin();

  const paidAgents = catalog.filter(c => c.kind === 'agent');
  const smallModelItem = catalog.find(c => c.key === 'feature_small_model');
  const customPluginItem = catalog.find(c => c.key === 'feature_custom_plugins');

  const [newAgentName, setNewAgentName] = useState('');
  const [agentSettings, setAgentSettings] = useState<Record<string, { mode: string; model: string; instructions: string }>>({});
  const [teachQ, setTeachQ] = useState<Record<string, string>>({});
  const [teachA, setTeachA] = useState<Record<string, string>>({});
  const [customPlugin, setCustomPlugin] = useState({ name: '', command: '', url: '' });
  const [lastSecret, setLastSecret] = useState<{ command: string; secret: string } | null>(null);

  if (!activeGroup || !user) {
    return (
      <div className="kin-card p-8 text-center text-sm text-[#555D70]">
        Select or create a group in the sidebar to configure group Agents and slash-command Plugins.
      </div>
    );
  }

  const isOwner = activeGroup.owner === user.id;

  return (
    <div className="space-y-8">
      {/* === 6 ZERO-API PERSONA ROUTER AGENTS (@Tasky, @RollCall, @Wiki, @Shield, @Butler, @Pilot) === */}
      <PersonaAgentsStudio />

      {/* === CUSTOM TEACHABLE AGENTS & SMALL MODELS (README.md + IMPROVE.md Phase 3) === */}
      <section className="space-y-4 border-t border-[#E4E7EE] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-[#17191E]">
              <Bot className="h-5 w-5 text-[#5267FF]" /> Per-Group Agents &amp; Small Models
            </h1>
            <p className="text-xs text-[#555D70]">
              Agents only see messages starting with <code className="font-mono">@their-name</code>. Built-in mode needs no model; set{' '}
              <code className="font-mono">MODEL_URL</code> (e.g. Ollama) for Small model mode.
            </p>
          </div>

          {isOwner && (
            <form
              className="flex gap-2"
              onSubmit={async e => {
                e.preventDefault();
                try {
                  await api(`/agents/group/${activeGroup.id}`, 'POST', { name: newAgentName });
                  setNewAgentName('');
                  await refreshGroupModules();
                  notify('Agent created');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input
                className="kin-input !py-1.5 w-48"
                placeholder="Agent name (e.g. helper)"
                value={newAgentName}
                onChange={e => setNewAgentName(e.target.value)}
                required
              />
              <button type="submit" className="kin-btn-primary shrink-0 !py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Add Agent
              </button>
            </form>
          )}
        </div>

        {/* Paid Agents Catalog Strip with Server-Enforced Lock Badges & Upgrade Modals */}
        {paidAgents.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {paidAgents.map(pa => {
              const unlocked = hasAccess(pa.key);
              return (
                <div key={pa.key} className="notebook-sheet p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#17191E]">{pa.name}</span>
                      <span className={`kin-badge ${unlocked ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                        {unlocked ? '✓ Unlocked' : <><Lock className="h-3 w-3" /> {currencySymbol}{pa.displayPrice ?? pa.priceInr}</>}
                      </span>
                    </div>
                    <p className="text-xs text-[#555D70]">{pa.description}</p>
                  </div>
                  {unlocked ? (
                    isOwner && (
                      <button
                        type="button"
                        className="kin-btn-primary shrink-0 !py-1.5 text-xs"
                        onClick={async () => {
                          try {
                            await api(`/agents/group/${activeGroup.id}`, 'POST', {
                              name: pa.key.replace(/^agent_/, ''),
                              catalogKey: pa.key,
                              instructions: pa.description,
                            });
                            await refreshGroupModules();
                            notify(`Deployed ${pa.name} to ${activeGroup.name}`);
                          } catch (err) {
                            notify((err as Error).message);
                          }
                        }}
                      >
                        Deploy
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      className="kin-btn shrink-0 !py-1.5 text-xs"
                      onClick={() => onRequestUpgrade?.(pa)}
                    >
                      <Lock className="h-3 w-3" /> Unlock
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {agents.length === 0 ? (
          <div className="kin-card p-6 text-sm text-[#555D70]">
            No agents in <strong>{activeGroup.name}</strong> yet.{' '}
            {isOwner ? 'Create one above, then call @name question or @name track: item in chat.' : 'Ask the group owner to add an agent.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {agents.map(a => {
              const cfg = agentSettings[a.id] || { mode: a.mode, model: a.model, instructions: a.instructions };
              const missed = [...new Set(a.log.filter(l => !l.answered).map(l => l.q))];
              return (
                <div key={a.id} className="kin-card p-4 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold text-[#5267FF]">@{a.name}</span>
                        <span className="kin-badge bg-[#F1F3F8] text-[#374151]">{a.mode}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#6B7280]">
                        {a.examples.length} examples · {a.items.length} tracked items · {a.log.length} logged queries
                      </p>
                    </div>
                    {isOwner && (
                      <button
                        type="button"
                        className="kin-btn-ghost !py-1 text-xs"
                        onClick={async () => {
                          const out = await api<{ jsonl: string }>(`/agents/${a.id}/export`);
                          await navigator.clipboard.writeText(out.jsonl).catch(() => {});
                          notify('Copied JSONL training data to clipboard');
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy JSONL
                      </button>
                    )}
                  </div>

                  {/* Owner-only configuration & "Teach me" (IMPROVE Phase 3.5) */}
                  {isOwner && (
                    <div className="space-y-3 rounded-lg border border-[#E4E7EE] bg-[#FAFBFD] p-3">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          className="kin-input !py-1.5 !text-xs"
                          value={cfg.mode}
                          onChange={e => setAgentSettings(p => ({ ...p, [a.id]: { ...cfg, mode: e.target.value } }))}
                        >
                          <option value="builtin">Built-in TF-IDF matching</option>
                          <option value="model" disabled={!modelAvailable}>
                            Small model {modelAvailable ? '(MODEL_URL ready)' : '(set MODEL_URL)'}
                          </option>
                        </select>
                        <input
                          className="kin-input !py-1.5 !text-xs font-mono"
                          placeholder="Model name (e.g. qwen2.5:1.5b)"
                          value={cfg.model}
                          onChange={e => setAgentSettings(p => ({ ...p, [a.id]: { ...cfg, model: e.target.value } }))}
                        />
                      </div>
                      <textarea
                        className="kin-input !py-1.5 !text-xs min-h-[54px]"
                        placeholder="System instructions..."
                        value={cfg.instructions}
                        onChange={e => setAgentSettings(p => ({ ...p, [a.id]: { ...cfg, instructions: e.target.value } }))}
                      />
                      <button
                        type="button"
                        className="kin-btn !py-1.5 text-xs"
                        onClick={async () => {
                          if (cfg.mode === 'model' && !hasAccess('feature_small_model') && smallModelItem) {
                            onRequestUpgrade?.(smallModelItem);
                            return;
                          }
                          try {
                            await api(`/agents/${a.id}`, 'PATCH', cfg);
                            await refreshGroupModules();
                            notify(`Saved @${a.name} settings`);
                          } catch (err) {
                            notify((err as Error).message);
                          }
                        }}
                      >
                        <Save className="h-3.5 w-3.5" /> Save Settings
                      </button>

                      {missed.length > 0 && (
                        <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                          <strong>Unanswered questions:</strong> {missed.slice(-4).join(' · ')}
                        </div>
                      )}

                      <form
                        className="space-y-2 border-t border-[#E4E7EE] pt-2.5"
                        onSubmit={async e => {
                          e.preventDefault();
                          try {
                            await api(`/agents/${a.id}/examples`, 'POST', { q: teachQ[a.id] || '', a: teachA[a.id] || '' });
                            setTeachQ(p => ({ ...p, [a.id]: '' }));
                            setTeachA(p => ({ ...p, [a.id]: '' }));
                            await refreshGroupModules();
                            notify(`Taught @${a.name} a new example`);
                          } catch (err) {
                            notify((err as Error).message);
                          }
                        }}
                      >
                        <div className="font-mono text-[11px] font-semibold uppercase text-[#5267FF]">
                          Teach @{a.name} (Owner Only)
                        </div>
                        <input
                          className="kin-input !py-1.5 !text-xs"
                          placeholder="Question (e.g. When is the sprint demo?)"
                          value={teachQ[a.id] || ''}
                          onChange={e => setTeachQ(p => ({ ...p, [a.id]: e.target.value }))}
                          required
                        />
                        <div className="flex gap-2">
                          <input
                            className="kin-input !py-1.5 !text-xs"
                            placeholder="Answer (e.g. Friday at 5 pm.)"
                            value={teachA[a.id] || ''}
                            onChange={e => setTeachA(p => ({ ...p, [a.id]: e.target.value }))}
                            required
                          />
                          <button type="submit" className="kin-btn-primary shrink-0 !py-1.5 text-xs">
                            <Sparkles className="h-3.5 w-3.5" /> Teach
                          </button>
                        </div>
                      </form>

                      {a.examples.length > 0 && (
                        <div className="space-y-1">
                          {a.examples.slice(-6).map(ex => (
                            <div key={ex.id} className="flex items-center justify-between rounded bg-white px-2.5 py-1 text-xs border border-[#EFF1F6]">
                              <span className="truncate">
                                <strong>Q:</strong> {ex.q} → {ex.a}
                              </span>
                              <button
                                type="button"
                                className="ml-2 text-rose-600 hover:underline shrink-0"
                                onClick={async () => {
                                  await api(`/agents/${a.id}/examples/${ex.id}`, 'DELETE');
                                  await refreshGroupModules();
                                }}
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* User-visible & deletable Agent Logs (IMPROVE Phase 3.5) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">
                        {isOwner ? 'Group Query Logs' : 'Your Logged Queries'} ({a.log.length})
                      </span>
                      {a.log.length > 0 && (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline"
                          onClick={async () => {
                            await api(`/agents/${a.id}/logs`, 'DELETE');
                            await refreshGroupModules();
                            notify('Deleted agent query logs');
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete {isOwner ? 'All' : 'My Logs'}
                        </button>
                      )}
                    </div>
                    {a.log.length === 0 ? (
                      <p className="text-xs text-[#6B7280]">No logged questions stored.</p>
                    ) : (
                      <div className="space-y-1">
                        {a.log.slice(-5).map(l => (
                          <div key={l.id} className="flex items-center justify-between rounded-md bg-[#F6F7FA] px-2.5 py-1.5 text-xs">
                            <span className="truncate">
                              <strong className="font-mono text-[11px]">@{l.by}:</strong> {l.q}{' '}
                              <span className={`font-mono text-[10px] ${l.answered ? 'text-emerald-600' : 'text-amber-600'}`}>
                                ({l.answered ? 'answered' : 'missed'})
                              </span>
                            </span>
                            <button
                              type="button"
                              className="ml-2 text-[#6B7280] hover:text-rose-600"
                              onClick={async () => {
                                await api(`/agents/${a.id}/logs/${l.id}`, 'DELETE');
                                await refreshGroupModules();
                              }}
                              title="Delete entry"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* === SLASH-COMMAND PLUGINS (README.md) === */}
      <section className="space-y-4 border-t border-[#E4E7EE] pt-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#17191E]">
            <Plug className="h-5 w-5 text-[#5267FF]" /> Slash-Command Plugins
          </h2>
          <p className="text-xs text-[#555D70]">
            Plugins receive signed POST payloads with <code className="font-mono">x-kin-signature</code> (HMAC-SHA256). Custom hosts must be listed in{' '}
            <code className="font-mono">PLUGIN_ALLOWED_HOSTS</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="kin-card p-4 space-y-3">
            <div className="font-mono text-xs font-semibold uppercase text-[#6B7280]">Installed &amp; Sample Catalog</div>
            {plugins.map(p => (
              <div key={p.id} className="flex items-start justify-between gap-2 rounded-lg border border-[#E4E7EE] bg-[#FAFBFD] p-3">
                <div>
                  <div className="font-mono text-xs font-bold text-[#5267FF]">
                    /{p.command} · <span className="text-[#17191E]">{p.name}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#555D70]">{p.help || p.url}</div>
                </div>
                {isOwner && (
                  <button
                    type="button"
                    className="kin-btn-ghost !py-1 text-xs !text-rose-600"
                    onClick={async () => {
                      await api(`/plugins/group/${activeGroup.id}/${p.id}`, 'DELETE');
                      await refreshGroupModules();
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}

            {isOwner && (
              <div className="flex flex-wrap gap-2 pt-1">
                {Object.entries(pluginCatalog)
                  .filter(([, c]) => !plugins.some(i => i.command === c.command))
                  .map(([key, c]) => (
                    <button
                      key={key}
                      type="button"
                      className="kin-btn-primary text-xs"
                      onClick={async () => {
                        await api(`/plugins/group/${activeGroup.id}`, 'POST', { key });
                        await refreshGroupModules();
                        notify(`Installed /${c.command}`);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Install {c.name} (/{c.command})
                    </button>
                  ))}
              </div>
            )}
          </div>

          {isOwner && (
            <form
              className="kin-card p-4 space-y-3"
              onSubmit={async e => {
                e.preventDefault();
                if (!hasAccess('feature_custom_plugins') && customPluginItem) {
                  onRequestUpgrade?.(customPluginItem);
                  return;
                }
                try {
                  const res = await api<{ secret: string; command: string }>(`/plugins/group/${activeGroup.id}`, 'POST', customPlugin);
                  setLastSecret({ command: res.command, secret: res.secret });
                  setCustomPlugin({ name: '', command: '', url: '' });
                  await refreshGroupModules();
                  notify(`Installed custom /${res.command}`);
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <div className="font-mono text-xs font-semibold uppercase text-[#6B7280]">Install Custom Plugin</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="kin-input"
                  placeholder="Plugin name"
                  value={customPlugin.name}
                  onChange={e => setCustomPlugin(p => ({ ...p, name: e.target.value }))}
                  required
                />
                <input
                  className="kin-input font-mono"
                  placeholder="command (no /)"
                  value={customPlugin.command}
                  onChange={e => setCustomPlugin(p => ({ ...p, command: e.target.value }))}
                  required
                />
              </div>
              <input
                className="kin-input font-mono"
                placeholder="http://127.0.0.1:4100/my-hook"
                value={customPlugin.url}
                onChange={e => setCustomPlugin(p => ({ ...p, url: e.target.value }))}
                required
              />
              <button type="submit" className="kin-btn w-full">
                Install Signed Plugin
              </button>
              {lastSecret && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-950">
                  <div className="font-semibold">Signing secret for /{lastSecret.command} (shown once):</div>
                  <code className="mt-1 block break-all font-mono text-[11px]">{lastSecret.secret}</code>
                </div>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
