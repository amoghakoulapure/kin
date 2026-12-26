import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Kanban,
  MessageSquare,
  Plus,
  Rocket,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api, KinSprint, KinTicket } from '../../lib/kinApi';

interface SprintBoardViewProps {
  onCreateGroupClick?: () => void;
}

const COLUMNS: { key: KinTicket['status']; label: string; dot: string }[] = [
  { key: 'todo', label: 'To Do', dot: 'bg-slate-400' },
  { key: 'doing', label: 'In Progress', dot: 'bg-[#5267FF]' },
  { key: 'done', label: 'Done', dot: 'bg-emerald-500' },
];

const SPRINT_STATUS_STYLE: Record<KinSprint['status'], string> = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  changes: 'bg-rose-50 text-rose-700 border-rose-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const SprintBoardView: React.FC<SprintBoardViewProps> = ({ onCreateGroupClick }) => {
  const { user, activeGroup, tickets, sprints, pods, refreshGroupModules, refreshWork, notify } = useKin();

  const [section, setSection] = useState<'both' | 'tickets' | 'sprints'>('both');
  const [newTicketTitle, setNewTicketTitle] = useState('');
  const [subtaskDraft, setSubtaskDraft] = useState<Record<string, string>>({});
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);

  // Sprint creation & delivery/review drafts
  const [showNewSprint, setShowNewSprint] = useState(false);
  const [sprintForm, setSprintForm] = useState({ title: '', brief: '', stipend: '1500' });
  const [submitDraft, setSubmitDraft] = useState<Record<string, string>>({});
  const [reviewDraft, setReviewDraft] = useState<Record<string, string>>({});

  const todoCount = tickets.filter(t => t.status === 'todo').length;
  const doingCount = tickets.filter(t => t.status === 'doing').length;
  const doneCount = tickets.filter(t => t.status === 'done').length;
  const pctDone = tickets.length ? Math.round((doneCount / tickets.length) * 100) : 0;

  const patchTicket = async (tid: string, body: Record<string, unknown>) => {
    try {
      await api(`/work/tickets/${tid}`, 'PATCH', body);
      await Promise.all([refreshGroupModules(), refreshWork()]);
    } catch (err) {
      notify((err as Error).message);
    }
  };

  const sprintAction = async (sid: string, action: string, body?: Record<string, unknown>) => {
    try {
      await api(`/work/sprints/${sid}/${action}`, 'POST', body);
      await refreshWork();
      notify(`Sprint ${action} updated`);
    } catch (err) {
      notify((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & View Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#17191E]">
            Project Management &amp; Sprint Plan
          </h1>
          <p className="text-xs text-[#555D70]">
            {activeGroup
              ? `Active Group Board: ${activeGroup.name} · ${activeGroup.members.length} member(s)`
              : 'Manage open sprints globally, or select/create a group for Kanban tickets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E4E7EE] bg-white p-0.5 text-xs font-medium">
            {(
              [
                ['both', 'Overview'],
                ['tickets', `Tickets (${tickets.length})`],
                ['sprints', `Sprints (${sprints.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSection(k)}
                className={`rounded-md px-3 py-1 transition ${
                  section === k ? 'bg-[#17191E] text-white' : 'text-[#555D70] hover:text-[#17191E]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="kin-btn-primary text-xs"
            onClick={() => setShowNewSprint(v => !v)}
          >
            <Plus className="h-3.5 w-3.5" />
            Post Sprint
          </button>
        </div>
      </div>

      {/* Sprint Velocity KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="kin-card p-3.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#6B7280]">Ticket Progress</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[#17191E]">{pctDone}%</span>
            <span className="font-mono text-xs text-[#555D70]">
              {doneCount}/{tickets.length} done
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEF4]">
            <div className="h-full rounded-full bg-[#5267FF] transition-all" style={{ width: `${pctDone}%` }} />
          </div>
        </div>

        <div className="kin-card p-3.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#6B7280]">In Progress</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#5267FF]">{doingCount}</span>
            <span className="text-xs text-[#555D70]">{todoCount} queued</span>
          </div>
        </div>

        <div className="kin-card p-3.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#6B7280]">Active Sprints</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#17191E]">
              {sprints.filter(s => s.status !== 'completed').length}
            </span>
            <span className="text-xs text-emerald-600">
              {sprints.filter(s => s.status === 'completed').length} completed
            </span>
          </div>
        </div>

        <div className="kin-card p-3.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#6B7280]">Matched Pods</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#17191E]">{pods.length}</span>
            <span className="text-xs text-[#555D70]">shared boards</span>
          </div>
        </div>
      </div>

      {/* Collapsible Post Sprint Form */}
      {showNewSprint && (
        <form
          className="kin-card border-[#5267FF]/35 bg-[#FAFBFD] p-4 space-y-3"
          onSubmit={async e => {
            e.preventDefault();
            try {
              await api('/work/sprints', 'POST', {
                title: sprintForm.title,
                brief: sprintForm.brief,
                stipend: Number(sprintForm.stipend) || 0,
              });
              setSprintForm({ title: '', brief: '', stipend: '1500' });
              setShowNewSprint(false);
              await refreshWork();
              notify('Sprint posted to board');
            } catch (err) {
              notify((err as Error).message);
            }
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#17191E] flex items-center gap-1.5">
              <Rocket className="h-4 w-4 text-[#5267FF]" /> Post a New Sprint Plan
            </h2>
            <button type="button" className="text-xs text-[#555D70] hover:text-[#17191E]" onClick={() => setShowNewSprint(false)}>
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              className="kin-input sm:col-span-3"
              placeholder="Sprint title (e.g. Checkout QA Audit & Edge Case Fix)"
              value={sprintForm.title}
              onChange={e => setSprintForm(p => ({ ...p, title: e.target.value }))}
              required
            />
            <input
              className="kin-input"
              type="number"
              min={0}
              placeholder="Stipend (₹)"
              value={sprintForm.stipend}
              onChange={e => setSprintForm(p => ({ ...p, stipend: e.target.value }))}
            />
          </div>
          <textarea
            className="kin-input min-h-[70px]"
            placeholder="Brief: deliverables, acceptance criteria, and timeline..."
            value={sprintForm.brief}
            onChange={e => setSprintForm(p => ({ ...p, brief: e.target.value }))}
            required
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#6B7280]">
              Note from README: stipend is informational (no payment handling yet).
            </span>
            <button type="submit" className="kin-btn-primary">
              Publish Sprint
            </button>
          </div>
        </form>
      )}

      {/* === KANBAN TICKET BOARD === */}
      {section !== 'sprints' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#374151]">
              <Kanban className="h-4 w-4 text-[#5267FF]" />
              Group Ticket Board {activeGroup ? `— ${activeGroup.name}` : ''}
            </h2>
            {activeGroup && (
              <form
                className="flex w-full gap-2 sm:w-auto"
                onSubmit={async e => {
                  e.preventDefault();
                  if (!newTicketTitle.trim()) return;
                  try {
                    await api(`/work/group/${activeGroup.id}/tickets`, 'POST', { title: newTicketTitle });
                    setNewTicketTitle('');
                    await refreshGroupModules();
                    notify('Ticket created');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                <input
                  className="kin-input !py-1.5 sm:w-64"
                  placeholder="Add a ticket to this group..."
                  value={newTicketTitle}
                  onChange={e => setNewTicketTitle(e.target.value)}
                />
                <button type="submit" className="kin-btn shrink-0 !py-1.5">
                  <Plus className="h-3.5 w-3.5" /> Ticket
                </button>
              </form>
            )}
          </div>

          {!activeGroup ? (
            <div className="kin-card p-6 text-center space-y-2">
              <p className="text-sm text-[#4B5263]">
                Tickets belong to a Group or Pod. Select a group in the sidebar or create one to start your Kanban board.
              </p>
              {onCreateGroupClick && (
                <button type="button" className="kin-btn-primary" onClick={onCreateGroupClick}>
                  Create Your First Group
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {COLUMNS.map(col => {
                const items = tickets.filter(t => t.status === col.key);
                return (
                  <div key={col.key} className="rounded-xl border border-[#E4E7EE] bg-[#EEF0F6]/70 p-3 space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
                          {col.label}
                        </span>
                      </div>
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-[#555D70]">
                        {items.length}
                      </span>
                    </div>

                    {items.length === 0 && (
                      <div className="rounded-lg border border-dashed border-[#D5DAE5] py-6 text-center text-xs text-[#6B7280]">
                        No tickets in {col.label.toLowerCase()}
                      </div>
                    )}

                    {items.map(t => {
                      const isExpanded = expandedTicket === t.id;
                      const doneSubs = t.subtasks.filter(s => s.done).length;
                      return (
                        <div key={t.id} className="kin-card p-3 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedTicket(isExpanded ? null : t.id)}
                              className="text-left text-sm font-medium text-[#17191E] hover:text-[#5267FF]"
                            >
                              {t.title}
                            </button>
                            <select
                              aria-label="Ticket status"
                              className="rounded border border-[#D5DAE5] bg-[#FAFBFD] px-1.5 py-0.5 font-mono text-[11px] text-[#374151]"
                              value={t.status}
                              onChange={e => patchTicket(t.id, { status: e.target.value })}
                            >
                              <option value="todo">todo</option>
                              <option value="doing">doing</option>
                              <option value="done">done</option>
                            </select>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
                            <span className="font-mono">@{t.assignee}</span>
                            <button
                              type="button"
                              onClick={() => setExpandedTicket(isExpanded ? null : t.id)}
                              className="inline-flex items-center gap-2 hover:text-[#17191E]"
                            >
                              <span>
                                ✓ {doneSubs}/{t.subtasks.length}
                              </span>
                              <span className="inline-flex items-center gap-0.5">
                                <MessageSquare className="h-3 w-3" /> {t.comments.length}
                              </span>
                            </button>
                          </div>

                          {/* Subtasks preview or expanded detail */}
                          {(isExpanded || t.subtasks.length > 0) && (
                            <div className="space-y-1 border-t border-[#EFF1F6] pt-2">
                              {t.subtasks.map((st, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => patchTicket(t.id, { toggle: idx })}
                                  className="flex w-full items-center gap-1.5 text-left text-xs text-[#374151] hover:text-[#17191E]"
                                >
                                  {st.done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                  ) : (
                                    <Circle className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                                  )}
                                  <span className={st.done ? 'line-through text-[#9CA3AF]' : ''}>{st.text}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {isExpanded && (
                            <div className="space-y-2 border-t border-[#EFF1F6] pt-2">
                              {/* Add subtask */}
                              <form
                                className="flex gap-1.5"
                                onSubmit={e => {
                                  e.preventDefault();
                                  const v = (subtaskDraft[t.id] || '').trim();
                                  if (!v) return;
                                  setSubtaskDraft(p => ({ ...p, [t.id]: '' }));
                                  patchTicket(t.id, { subtask: v });
                                }}
                              >
                                <input
                                  className="kin-input !py-1 !text-xs"
                                  placeholder="Add subtask..."
                                  value={subtaskDraft[t.id] || ''}
                                  onChange={e => setSubtaskDraft(p => ({ ...p, [t.id]: e.target.value }))}
                                />
                                <button type="submit" className="kin-btn-ghost !py-1 !px-2 text-xs">
                                  +
                                </button>
                              </form>

                              {/* Comments */}
                              {t.comments.length > 0 && (
                                <div className="space-y-1 rounded-md bg-[#F6F7FA] p-2 text-xs">
                                  {t.comments.map((c, ci) => (
                                    <div key={ci}>
                                      <strong className="font-mono text-[11px] text-[#5267FF]">@{c.by}:</strong>{' '}
                                      <span className="text-[#374151]">{c.text}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              <form
                                className="flex gap-1.5"
                                onSubmit={e => {
                                  e.preventDefault();
                                  const v = (commentDraft[t.id] || '').trim();
                                  if (!v) return;
                                  setCommentDraft(p => ({ ...p, [t.id]: '' }));
                                  patchTicket(t.id, { comment: v });
                                }}
                              >
                                <input
                                  className="kin-input !py-1 !text-xs"
                                  placeholder="Post comment..."
                                  value={commentDraft[t.id] || ''}
                                  onChange={e => setCommentDraft(p => ({ ...p, [t.id]: e.target.value }))}
                                />
                                <button type="submit" className="kin-btn !py-1 !px-2.5 text-xs">
                                  <Send className="h-3 w-3" />
                                </button>
                              </form>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* === SPRINT PLAN & DELIVERY LOOP === */}
      {section !== 'tickets' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#374151]">
              <Rocket className="h-4 w-4 text-[#5267FF]" />
              Sprint Plan Loop (Post → Apply → Pick → Submit → Review)
            </h2>
            <span className="font-mono text-xs text-[#6B7280]">{sprints.length} sprint(s)</span>
          </div>

          {sprints.length === 0 ? (
            <div className="kin-card p-6 text-center space-y-2">
              <p className="text-sm text-[#4B5263]">No sprints posted yet. Post a sprint to kick off the delivery loop.</p>
              <button type="button" className="kin-btn-primary" onClick={() => setShowNewSprint(true)}>
                <Plus className="h-3.5 w-3.5" /> Post First Sprint
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {sprints.map(s => {
                const isOwner = s.ownerId === user?.id;
                const isWorker = s.worker?.id === user?.id;
                return (
                  <div key={s.id} className="kin-card p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-semibold text-[#17191E]">{s.title}</h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#555D70]">
                            <span className="font-mono">by @{s.owner}</span>
                            <span>·</span>
                            <span className="font-mono font-semibold text-[#17191E]">₹{s.stipend}</span>
                            <span>·</span>
                            <span>{s.applicantCount} applicant(s)</span>
                            {s.worker && (
                              <>
                                <span>·</span>
                                <span className="font-mono text-[#5267FF]">worker @{s.worker.name}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <span
                          className={`kin-badge border uppercase ${SPRINT_STATUS_STYLE[s.status]}`}
                        >
                          {s.status.replace('_', ' ')}
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-[#374151]">{s.brief}</p>

                      {/* Private delivery & review (visible only to poster & selected worker) */}
                      {s.submission && (
                        <div className="rounded-lg border border-[#E4E7EE] bg-[#F8F9FC] p-2.5 text-xs">
                          <div className="font-mono text-[10.5px] font-semibold uppercase text-[#5267FF]">
                            Submitted Delivery (Private)
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-[#17191E]">{s.submission}</p>
                        </div>
                      )}
                      {s.review && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs">
                          <div className="font-mono text-[10.5px] font-semibold uppercase text-emerald-700">
                            Reviewer Feedback
                          </div>
                          <p className="mt-1 text-emerald-950">{s.review}</p>
                        </div>
                      )}
                    </div>

                    {/* Contextual Sprint Actions */}
                    <div className="border-t border-[#EFF1F6] pt-3 space-y-2">
                      {s.status === 'open' && !isOwner && (
                        s.applied ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5267FF]">
                            <Clock className="h-3.5 w-3.5" /> Application sent — waiting for @{s.owner} to pick
                          </div>
                        ) : (
                          <button type="button" className="kin-btn-primary text-xs" onClick={() => sprintAction(s.id, 'apply')}>
                            <Sparkles className="h-3.5 w-3.5" /> Apply to Sprint
                          </button>
                        )
                      )}

                      {s.status === 'open' && isOwner && (
                        <div className="space-y-1.5">
                          <div className="font-mono text-[11px] uppercase text-[#6B7280]">
                            Applicants ({s.applicants?.length || 0})
                          </div>
                          {!s.applicants?.length ? (
                            <p className="text-xs text-[#6B7280]">Waiting for applicants to apply.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {s.applicants.map(a => (
                                <button
                                  key={a.id}
                                  type="button"
                                  className="kin-btn text-xs !py-1"
                                  onClick={() => sprintAction(s.id, 'pick', { username: a.name })}
                                >
                                  <UserCheck className="h-3.5 w-3.5" /> Pick @{a.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {isWorker && ['in_progress', 'changes'].includes(s.status) && (
                        <form
                          className="flex gap-2"
                          onSubmit={e => {
                            e.preventDefault();
                            const text = (submitDraft[s.id] || '').trim();
                            if (!text) return;
                            setSubmitDraft(p => ({ ...p, [s.id]: '' }));
                            sprintAction(s.id, 'submit', { text });
                          }}
                        >
                          <input
                            className="kin-input !py-1.5 !text-xs"
                            placeholder="Delivery summary & PR / repo links..."
                            value={submitDraft[s.id] || ''}
                            onChange={e => setSubmitDraft(p => ({ ...p, [s.id]: e.target.value }))}
                            required
                          />
                          <button type="submit" className="kin-btn-primary shrink-0 !py-1.5 text-xs">
                            Submit
                          </button>
                        </form>
                      )}

                      {isOwner && s.status === 'submitted' && (
                        <div className="space-y-2">
                          <input
                            className="kin-input !py-1.5 !text-xs"
                            placeholder="Write review feedback..."
                            value={reviewDraft[s.id] || ''}
                            onChange={e => setReviewDraft(p => ({ ...p, [s.id]: e.target.value }))}
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              className="kin-btn-primary flex-1 !py-1.5 text-xs"
                              onClick={() => sprintAction(s.id, 'review', { text: reviewDraft[s.id] || 'Accepted!', accept: true })}
                            >
                              Accept &amp; Complete
                            </button>
                            <button
                              type="button"
                              className="kin-btn-ghost flex-1 !py-1.5 text-xs"
                              onClick={() => sprintAction(s.id, 'review', { text: reviewDraft[s.id] || 'Please revise', accept: false })}
                            >
                              Request Changes
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
