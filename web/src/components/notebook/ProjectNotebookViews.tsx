import React, { useEffect, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Copy,
  Flag,
  GanttChartSquare,
  Kanban,
  List,
  Lock,
  Plus,
  Send,
  Sparkles,
  StickyNote,
  UserPlus,
  Users,
} from 'lucide-react';
import { CatalogItem, ProjectNotebook, ProjectTask } from '../../lib/kinApi';

interface ProjectNotebookViewsProps {
  project: ProjectNotebook;
  currentUserId: string;
  hasGanttAi: boolean;
  ganttCatalogItem?: CatalogItem;
  onAddTask: (pid: string, payload: Record<string, unknown>) => Promise<unknown>;
  onUpdateTask: (pid: string, tid: string, patch: Record<string, unknown>) => Promise<unknown>;
  onAddUpdate: (pid: string, text: string, internalOnly?: boolean) => Promise<unknown>;
  onSendInvite: (pid: string, username: string, role: string) => Promise<unknown>;
  onUpdateRole: (pid: string, uid: string, role: string) => Promise<unknown>;
  onUpdateClientRequest: (pid: string, rid: string, patch: { status?: string; teamReply?: string }) => Promise<unknown>;
  onUpdateProject: (pid: string, patch: Record<string, unknown>) => Promise<unknown>;
  onRequestUpgrade: (item: CatalogItem) => void;
  notify: (msg: string) => void;
}

const PRESET_ROLES = [
  'Project Manager',
  'Full-Stack Dev',
  'Frontend Dev',
  'Backend Dev',
  'UI/UX Designer',
  'QA',
];

const STATUS_META: Record<ProjectTask['status'], { label: string; bg: string; bar: string }> = {
  in_progress: { label: 'IN PROGRESS', bg: 'bg-pink-600 text-white', bar: '#EC4899' },
  review: { label: 'REVIEW', bg: 'bg-amber-400 text-[#17191E]', bar: '#F59E0B' },
  todo: { label: 'READY', bg: 'bg-indigo-600 text-white', bar: '#5267FF' },
  done: { label: 'DONE', bg: 'bg-emerald-600 text-white', bar: '#10B981' },
};

const STAGE_PILL: Record<string, string> = {
  Initiation: 'bg-pink-50 text-pink-700',
  Planning: 'bg-indigo-50 text-indigo-700',
  Execution: 'bg-amber-50 text-amber-800',
  Launch: 'bg-emerald-50 text-emerald-700',
};

const PRIORITY_COLOR: Record<ProjectTask['priority'], string> = {
  urgent: 'text-rose-600',
  high: 'text-orange-500',
  medium: 'text-amber-500',
  low: 'text-slate-400',
};

export const ProjectNotebookViews: React.FC<ProjectNotebookViewsProps> = ({
  project,
  currentUserId,
  hasGanttAi,
  ganttCatalogItem,
  onAddTask,
  onUpdateTask,
  onAddUpdate,
  onSendInvite,
  onUpdateRole,
  onUpdateClientRequest,
  onUpdateProject,
  onRequestUpgrade,
  notify,
}) => {
  const [subView, setSubView] = useState<'list' | 'board' | 'gantt' | 'calendar' | 'team'>('list');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskStage, setNewTaskStage] = useState('Execution');
  const [newTaskPriority, setNewTaskPriority] = useState<ProjectTask['priority']>('medium');
  const [newTaskInternal, setNewTaskInternal] = useState(false);

  const [inviteUser, setInviteUser] = useState('');
  const [inviteRole, setInviteRole] = useState('Full-Stack Dev');
  const [customRole, setCustomRole] = useState('');
  const [stickyText, setStickyText] = useState('');
  const [passcodeInput, setPasscodeInput] = useState(project.clientPasscode || '');
  const [showPipelineSummary, setShowPipelineSummary] = useState(false);

  useEffect(() => {
    setPasscodeInput(project.clientPasscode || '');
  }, [project.id, project.clientPasscode]);

  const myMember = project.members.find(m => m.id === currentUserId);
  const isManager = project.ownerId === currentUserId || myMember?.role === 'Project Manager';

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      await onAddTask(project.id, {
        title: newTaskTitle,
        stage: newTaskStage,
        priority: newTaskPriority,
        internalOnly: newTaskInternal,
      });
      setNewTaskTitle('');
      notify('Task added to notebook');
    } catch (err) {
      notify((err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Project Notebook Header + Color-Coded Index Tabs (ClickUp / Notion / Jira inspired) */}
      <div className="notebook-sheet p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="mt-1 h-9 w-9 rounded-xl flex items-center justify-center font-mono text-sm font-bold text-white shadow-xs shrink-0"
              style={{ backgroundColor: project.coverColor || '#5267FF' }}
            >
              {project.title.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#17191E]">{project.title}</h1>
                <span className="rounded-full bg-[#F1EFE8] px-2.5 py-0.5 font-mono text-[10.5px] text-[#374151]">
                  {project.tag}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(project.clientAccessId).catch(() => {});
                    notify(`Copied Client Project ID: ${project.clientAccessId}`);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-emerald-800 hover:bg-emerald-100"
                  title="Share with client for Client Guest Portal"
                >
                  <Copy className="h-3 w-3" /> Client ID: {project.clientAccessId}
                </button>
              </div>
              <p className="mt-0.5 text-xs text-[#555D70]">{project.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#E5E2D9] bg-[#FAF9F5] px-2.5 py-1 font-mono text-[11px] text-[#374151]">
              Role: <strong>{myMember?.role || 'Member'}</strong>
            </span>
          </div>
        </div>

        {/* Tactile Color-Coded View Index Tabs */}
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#E5E2D9]">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['list', 'List', List, 'text-indigo-600'],
                ['board', 'Board', Kanban, 'text-blue-600'],
                ['gantt', 'Gantt', GanttChartSquare, 'text-rose-600'],
                ['calendar', 'Calendar', CalendarIcon, 'text-emerald-700'],
                ['team', `Team & Client (${project.featureRequests.length})`, Users, 'text-amber-700'],
              ] as const
            ).map(([k, label, Icon, colorCls]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSubView(k)}
                className={`tactile-tab flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold ${
                  subView === k ? `tactile-tab-active ${colorCls}` : 'text-[#555D70]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Quick Add Task Bar */}
          {subView !== 'team' && (
            <form className="flex flex-wrap items-center gap-1.5 pb-2" onSubmit={handleQuickAddTask}>
              <input
                className="kin-input !w-44 sm:!w-52 !py-1 !text-xs"
                placeholder="+ Add task to notebook..."
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
              />
              <select
                className="kin-input !w-auto !py-1 !text-xs"
                value={newTaskStage}
                onChange={e => setNewTaskStage(e.target.value)}
              >
                <option value="Initiation">Initiation</option>
                <option value="Planning">Planning</option>
                <option value="Execution">Execution</option>
                <option value="Launch">Launch</option>
              </select>
              <select
                className="kin-input !w-auto !py-1 !text-xs"
                value={newTaskPriority}
                onChange={e => setNewTaskPriority(e.target.value as ProjectTask['priority'])}
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <label className="inline-flex items-center gap-1 text-[11px] text-[#555D70] px-1">
                <input type="checkbox" checked={newTaskInternal} onChange={e => setNewTaskInternal(e.target.checked)} />
                Internal
              </label>
              <button type="submit" className="kin-btn !py-1 text-xs">
                <Plus className="h-3.5 w-3.5" /> Task
              </button>
            </form>
          )}
        </div>
      </div>

      {/* === 1. LIST VIEW (Reference Images 1, 3, 6: ClickUp/Notion Grouped Table) === */}
      {subView === 'list' && (
        <div key="list" className="page-turn-enter space-y-4">
          {(['in_progress', 'review', 'todo', 'done'] as const).map(st => {
            const groupTasks = project.tasks.filter(t => t.status === st);
            const meta = STATUS_META[st];
            return (
              <div key={st} className="notebook-sheet overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#EFECE4] bg-[#FAF9F5] px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span className={`rounded px-2 py-0.5 font-mono text-[10.5px] font-bold tracking-wider ${meta.bg}`}>
                      {meta.label}
                    </span>
                    <span className="font-mono text-xs text-[#6B7280]">{groupTasks.length}</span>
                  </div>
                  <div className="hidden md:grid grid-cols-4 gap-6 font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF] w-[420px]">
                    <span>Assignee</span>
                    <span>Due Date</span>
                    <span>Stage</span>
                    <span>Priority</span>
                  </div>
                </div>

                {groupTasks.length === 0 ? (
                  <div className="px-4 py-3 text-xs italic text-[#9CA3AF]">No tasks in {meta.label.toLowerCase()}.</div>
                ) : (
                  <div className="divide-y divide-[#F1EFE8]">
                    {groupTasks.map(t => (
                      <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm hover:bg-[#FAF9F5]">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: meta.bar }} />
                          <span className="font-mono text-[11px] text-[#6B7280] shrink-0">{t.key}</span>
                          <span className="font-medium truncate text-[#17191E]">{t.title}</span>
                          {t.internalOnly && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-600">
                              INTERNAL
                            </span>
                          )}
                          {t.subtasks.length > 0 && (
                            <span className="font-mono text-[10.5px] text-[#6B7280]">
                              ✓ {t.subtasks.filter(s => s.done).length}/{t.subtasks.length}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 md:w-[420px] md:grid md:grid-cols-4 md:gap-4 text-xs">
                          <span className="font-mono text-[11px] text-[#374151] truncate">@{t.assignee}</span>
                          <span className="font-mono text-[11px] text-[#555D70]">{t.dueDate}</span>
                          <span className={`inline-block rounded px-2 py-0.5 text-center font-mono text-[10px] font-semibold uppercase ${STAGE_PILL[t.stage] || 'bg-slate-100 text-slate-700'}`}>
                            {t.stage}
                          </span>
                          <div className="flex items-center justify-between gap-1">
                            <span className={`inline-flex items-center gap-1 font-mono text-[10.5px] uppercase ${PRIORITY_COLOR[t.priority]}`}>
                              <Flag className="h-3 w-3" /> {t.priority}
                            </span>
                            <select
                              aria-label="Move status"
                              className="rounded border border-[#E5E2D9] bg-white px-1 py-0.5 font-mono text-[10px]"
                              value={t.status}
                              onChange={e => onUpdateTask(project.id, t.id, { status: e.target.value })}
                            >
                              <option value="todo">Ready</option>
                              <option value="in_progress">Doing</option>
                              <option value="review">Review</option>
                              <option value="done">Done</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* === 2. BOARD VIEW (Reference Images 9 & 11: Jira Scrum/Kanban Board) === */}
      {subView === 'board' && (
        <div key="board" className="page-turn-enter grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {(['todo', 'in_progress', 'review', 'done'] as const).map(st => {
            const cols = project.tasks.filter(t => t.status === st);
            const meta = STATUS_META[st];
            return (
              <div key={st} className="rounded-xl border border-[#E5E2D9] bg-[#F1EFE8]/85 p-3 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#374151]">
                    {meta.label}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-[#555D70]">
                    {cols.length}
                  </span>
                </div>

                {cols.map(t => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-[#E5E2D9] bg-white p-3 shadow-xs space-y-2"
                    style={{ borderLeftWidth: '4px', borderLeftColor: meta.bar }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-[#5267FF]">{t.key}</span>
                      <Flag className={`h-3.5 w-3.5 ${PRIORITY_COLOR[t.priority]}`} />
                    </div>
                    <p className="text-sm font-medium text-[#17191E] leading-snug">{t.title}</p>
                    <div className="flex flex-wrap gap-1">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${STAGE_PILL[t.stage] || 'bg-slate-100'}`}>
                        {t.stage}
                      </span>
                      {t.tags.slice(0, 2).map(tag => (
                        <span key={tag} className="rounded bg-[#F7F6F2] px-1.5 py-0.5 font-mono text-[10px] text-[#555D70]">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between border-t border-[#F1EFE8] pt-2 text-[11px] text-[#6B7280]">
                      <span className="font-mono">@{t.assignee}</span>
                      <select
                        className="rounded border border-[#E5E2D9] bg-[#FAF9F5] px-1.5 py-0.5 font-mono text-[10px]"
                        value={t.status}
                        onChange={e => onUpdateTask(project.id, t.id, { status: e.target.value })}
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="review">Review</option>
                        <option value="done">Done</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* === 3. GANTT TIMELINE VIEW (Reference Image 2: ClickUp Gantt + Gated AI Pipeline Summary) === */}
      {subView === 'gantt' && (
        <div key="gantt" className="page-turn-enter notebook-sheet overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2D9] bg-[#FAF9F5] px-4 py-2.5">
            <div className="flex items-center gap-2 font-mono text-xs text-[#374151]">
              <span className="rounded border border-[#E5E2D9] bg-white px-2 py-0.5 font-semibold">Today</span>
              <span>Sprint Timeline · 2-Week Horizon</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!hasGanttAi && ganttCatalogItem) {
                  onRequestUpgrade(ganttCatalogItem);
                  return;
                }
                setShowPipelineSummary(v => !v);
              }}
              className={hasGanttAi ? 'kin-btn-primary !py-1 text-xs' : 'kin-btn-ghost !py-1 text-xs !border-amber-300 !bg-amber-50 !text-amber-900'}
            >
              {hasGanttAi ? <Sparkles className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              AI Pipeline Summary {!hasGanttAi && '· PRO'}
            </button>
          </div>

          <div className="relative overflow-x-auto p-4">
            {project.tasks.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6B7280]">
                No tasks in this notebook yet. Use the <strong>+ Add task</strong> bar above to create your first milestone.
              </div>
            ) : (
            <div className="min-w-[680px] space-y-2.5">
              {/* Day Header Row anchored to today */}
              {(() => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const days = Array.from({ length: 8 }, (_, i) => {
                  const d = new Date(today.getTime() + i * 864e5);
                  return {
                    iso: d.toISOString().slice(0, 10),
                    label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                  };
                });
                const parseDayOffset = (iso: string) => {
                  const parsed = new Date(iso + 'T00:00:00');
                  if (Number.isNaN(parsed.getTime())) return 0;
                  return Math.round((parsed.getTime() - today.getTime()) / 864e5);
                };
                const barColors = ['#A855F7', '#F97316', '#0EA5E9', '#FACC15', '#10B981', '#5267FF'];
                return (
                  <>
                    <div className="grid grid-cols-12 border-b border-[#EFECE4] pb-2 font-mono text-[10.5px] text-[#6B7280]">
                      <div className="col-span-4 font-semibold text-[#17191E]">Milestone / Task</div>
                      {days.map(d => (
                        <div key={d.iso} className="text-center">{d.label}</div>
                      ))}
                    </div>

                    {project.tasks.map((t, idx) => {
                      const rawStart = parseDayOffset(t.startDate);
                      const rawEnd = Math.max(rawStart, parseDayOffset(t.dueDate));
                      const startCol = Math.max(1, Math.min(8, rawStart + 1));
                      const endCol = Math.max(startCol, Math.min(8, rawEnd + 1));
                      const spanCols = Math.max(1, endCol - startCol + 1);
                      const barBg = barColors[idx % barColors.length];
                      return (
                        <div key={t.id} className="grid grid-cols-12 items-center gap-1 py-1.5 border-b border-[#F7F6F2]">
                          <div className="col-span-4 pr-3 flex items-center gap-2 min-w-0">
                            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: barBg }} />
                            <span className="truncate text-xs font-medium text-[#17191E]">{t.title}</span>
                          </div>
                          <div className="col-span-8 grid grid-cols-8 items-center">
                            <div
                              style={{
                                gridColumn: `${startCol} / span ${spanCols}`,
                                backgroundColor: barBg,
                              }}
                              className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-[11px] font-medium text-white shadow-xs"
                              title={`${t.startDate} → ${t.dueDate}`}
                            >
                              <span className="truncate font-mono">{t.key}</span>
                              <span className="ml-2 rounded-full bg-black/20 px-1.5 text-[10px]">@{t.assignee}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </div>
            )}

            {/* AI Pipeline Summary Floating Card (ClickUp Reference Image 2) */}
            {showPipelineSummary && hasGanttAi && (
              <div className="mt-4 ml-auto max-w-md rounded-xl border-2 border-[#5267FF]/50 bg-white p-4 shadow-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#17191E]">
                    <Sparkles className="h-4 w-4 text-[#5267FF]" /> Pipeline Summary
                  </span>
                  <span className="font-mono text-[10px] text-emerald-600">UNLOCKED</span>
                </div>
                <p className="text-xs leading-relaxed text-[#374151]">
                  <strong>{project.tasks.filter(t => t.status === 'done').length}</strong> of <strong>{project.tasks.length}</strong> tasks completed.{' '}
                  {project.tasks.filter(t => t.priority === 'urgent' && t.status !== 'done').length > 0
                    ? 'Urgent engineering items need attention before QA launch review.'
                    : 'Launch timeline is healthy with no urgent blockers.'}
                </p>
                <div className="text-xs">
                  <div className="font-semibold text-[#17191E] mb-1">Next Steps</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[#4B5263]">
                    {project.tasks.filter(t => t.status !== 'done').slice(0, 3).map(t => (
                      <li key={t.id}>
                        {t.title} (<span className="font-mono text-[10.5px]">@{t.assignee}</span>)
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* === 4. CALENDAR VIEW (Reference Image 5: Notion Calendar 5-Day Schedule) === */}
      {subView === 'calendar' && (
        <div key="calendar" className="page-turn-enter grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="notebook-sheet p-4 lg:col-span-9">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#17191E]">Sprint Schedule · 5-Day View</h2>
              <span className="font-mono text-xs text-[#6B7280]">Synced with project due dates</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, dIdx) => {
                const targetWeekday = dIdx + 1; // 1 = Mon .. 5 = Fri
                const dayTasks = project.tasks.filter(t => {
                  const parsed = new Date((t.dueDate || '') + 'T00:00:00');
                  if (Number.isNaN(parsed.getTime())) return dIdx === 0;
                  const wd = parsed.getDay(); // 0 Sun .. 6 Sat
                  const mapped = wd === 0 ? 1 : wd === 6 ? 5 : wd;
                  return mapped === targetWeekday;
                });
                const blockStyles = [
                  'border-l-purple-500 bg-purple-50 text-purple-950',
                  'border-l-sky-500 bg-sky-50 text-sky-950',
                  'border-l-amber-500 bg-amber-50 text-amber-950',
                  'border-l-emerald-500 bg-emerald-50 text-emerald-950',
                ];
                return (
                  <div key={day} className="min-h-[240px] rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] p-2.5 space-y-2">
                    <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-1.5">
                      <span className="text-xs font-bold text-[#17191E]">{day}</span>
                      <span className="font-mono text-[10px] text-[#6B7280]">{dayTasks.length} item(s)</span>
                    </div>
                    {dayTasks.length === 0 ? (
                      <div className="py-6 text-center text-[11px] italic text-[#9CA3AF]">No due tasks</div>
                    ) : (
                      dayTasks.map((t, i) => (
                        <div
                          key={t.id}
                          className={`rounded-md border-l-4 p-2 text-xs ${blockStyles[(dIdx + i) % blockStyles.length]}`}
                        >
                          <div className="font-mono text-[10px] opacity-75">{t.key} · {t.dueDate}</div>
                          <div className="font-semibold leading-snug mt-0.5">{t.title}</div>
                          <div className="mt-1 font-mono text-[10px]">@{t.assignee}</div>
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="notebook-sheet p-4 space-y-4 lg:col-span-3">
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">Team Tracks</div>
              <div className="mt-2 space-y-1.5 text-xs">
                {project.members.map((m, i) => (
                  <div key={m.id} className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-xs ${['bg-[#5267FF]', 'bg-emerald-500', 'bg-amber-500', 'bg-pink-500'][i % 4]}`} />
                    <span className="font-medium">@{m.name}</span>
                    <span className="ml-auto font-mono text-[10px] text-[#6B7280]">{m.role.split(' ')[0]}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-[#E5E2D9] pt-3">
              <div className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">Keyboard Shortcuts</div>
              <div className="mt-2 space-y-1.5 text-xs text-[#4B5263]">
                <div className="flex justify-between"><span>Quick Jump</span><kbd className="rounded border px-1 font-mono text-[10px]">⌘K</kbd></div>
                <div className="flex justify-between"><span>Project Views</span><kbd className="rounded border px-1 font-mono text-[10px]">1–5</kbd></div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* === 5. TEAM, GRANULAR ROLES, USERNAME INVITES & CLIENT REQUESTS === */}
      {subView === 'team' && (
        <div key="team" className="page-turn-enter grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Team & Roles + Username Invite */}
          <div className="notebook-sheet p-5 space-y-4 lg:col-span-6">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#17191E]">
              <Users className="h-4 w-4 text-[#5267FF]" /> Team &amp; Granular Roles ({project.members.length})
            </h2>

            <div className="space-y-2">
              {project.members.map(m => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] px-3 py-2 text-xs">
                  <div>
                    <strong className="text-[#17191E]">@{m.name}</strong>
                    {m.id === project.ownerId && (
                      <span className="ml-1.5 font-mono text-[10px] text-[#5267FF]">(Creator)</span>
                    )}
                  </div>
                  {isManager ? (
                    <select
                      className="kin-input !w-auto !py-1 !text-xs"
                      value={PRESET_ROLES.includes(m.role) ? m.role : 'custom'}
                      onChange={e => {
                        if (e.target.value !== 'custom') onUpdateRole(project.id, m.id, e.target.value);
                      }}
                    >
                      {PRESET_ROLES.map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                      {!PRESET_ROLES.includes(m.role) && <option value="custom">{m.role}</option>}
                    </select>
                  ) : (
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] border border-[#E5E2D9]">
                      {m.role}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {isManager && (
              <form
                className="space-y-2.5 border-t border-[#E5E2D9] pt-4"
                onSubmit={async e => {
                  e.preventDefault();
                  try {
                    const finalRole = inviteRole === '__custom__' ? (customRole.trim() || 'Collaborator') : inviteRole;
                    await onSendInvite(project.id, inviteUser, finalRole);
                    setInviteUser('');
                    setCustomRole('');
                    notify(`Invite sent to @${inviteUser} as ${finalRole}`);
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                <div className="font-mono text-[11px] font-semibold uppercase text-[#5267FF]">
                  Invite Collaborator by Unique Username
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    className="kin-input text-xs"
                    placeholder="Unique username (e.g. bala)"
                    value={inviteUser}
                    onChange={e => setInviteUser(e.target.value)}
                    required
                  />
                  <select className="kin-input text-xs" value={inviteRole} onChange={e => setInviteRole(e.target.value)}>
                    {PRESET_ROLES.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                    <option value="__custom__">Custom Role Tag…</option>
                  </select>
                </div>
                {inviteRole === '__custom__' && (
                  <input
                    className="kin-input text-xs"
                    placeholder="Custom role (e.g. Security Lead)"
                    value={customRole}
                    onChange={e => setCustomRole(e.target.value)}
                    required
                  />
                )}
                <button type="submit" className="kin-btn-primary w-full text-xs">
                  <UserPlus className="h-3.5 w-3.5" /> Send Project Invite
                </button>
              </form>
            )}

            {/* Client Access Settings & Sticky Note */}
            <div className="space-y-3 border-t border-[#E5E2D9] pt-4">
              <div className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">
                Client Portal Sticky Note &amp; Passcode
              </div>
              <form
                className="flex gap-2"
                onSubmit={async e => {
                  e.preventDefault();
                  if (!stickyText.trim()) return;
                  await onAddUpdate(project.id, stickyText, false);
                  setStickyText('');
                  notify('Posted sticky note to Client Portal');
                }}
              >
                <input
                  className="kin-input text-xs"
                  placeholder="Post live client progress sticky note..."
                  value={stickyText}
                  onChange={e => setStickyText(e.target.value)}
                />
                <button type="submit" className="kin-btn shrink-0 text-xs">
                  <StickyNote className="h-3.5 w-3.5" /> Post
                </button>
              </form>

              {isManager && (
                <div className="flex gap-2">
                  <input
                    className="kin-input text-xs"
                    placeholder="Optional Client Portal Passcode"
                    value={passcodeInput}
                    onChange={e => setPasscodeInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="kin-btn-ghost shrink-0 text-xs"
                    onClick={async () => {
                      await onUpdateProject(project.id, { clientPasscode: passcodeInput });
                      notify('Client portal passcode updated');
                    }}
                  >
                    Save Passcode
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Client Feature Requests Inbox (Manager Approval) */}
          <div className="notebook-sheet p-5 space-y-3 lg:col-span-6">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#17191E]">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Client Feature Requests ({project.featureRequests.length})
            </h2>
            {project.featureRequests.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                No client feature requests yet. Share Client ID <code className="font-mono font-semibold">{project.clientAccessId}</code> so clients can submit requests from the Client Portal.
              </p>
            ) : (
              project.featureRequests.map(r => (
                <div key={r.id} className="rounded-xl border border-[#E5E2D9] bg-[#FAF9F5] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-[#17191E]">{r.title}</strong>
                      <div className="font-mono text-[10.5px] text-[#6B7280]">
                        {r.kind} · {r.priority} · by {r.submittedBy}
                      </div>
                    </div>
                    {isManager ? (
                      <select
                        className="kin-input !w-auto !py-1 !text-xs font-mono"
                        value={r.status}
                        onChange={e => onUpdateClientRequest(project.id, r.id, { status: e.target.value })}
                      >
                        <option value="Under Review">Under Review</option>
                        <option value="Planned">Planned</option>
                        <option value="Completed">Completed</option>
                      </select>
                    ) : (
                      <span className="kin-badge bg-white border border-[#E5E2D9]">{r.status}</span>
                    )}
                  </div>
                  <p className="text-[#4B5263]">{r.description}</p>
                  {isManager && (
                    <form
                      className="flex gap-1.5"
                      onSubmit={async e => {
                        e.preventDefault();
                        const input = (e.currentTarget.elements.namedItem('reply') as HTMLInputElement);
                        if (!input.value.trim()) return;
                        await onUpdateClientRequest(project.id, r.id, { teamReply: input.value.trim() });
                        input.value = '';
                        notify('Sent reply to client portal');
                      }}
                    >
                      <input name="reply" className="kin-input !py-1 !text-xs" placeholder="Add team response visible in Client Portal..." defaultValue={r.teamReply} />
                      <button type="submit" className="kin-btn !py-1 text-xs"><Send className="h-3 w-3" /></button>
                    </form>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
