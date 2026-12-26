import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lightbulb,
  Paperclip,
  PhoneCall,
  Send,
  StickyNote,
  Users,
  Video,
} from 'lucide-react';
import { ClientPortalData } from '../../lib/kinApi';
import { KinBrand } from '../KinBrand';

interface ClientPortalViewProps {
  portal: ClientPortalData;
  appName: string;
  onSubmitRequest: (payload: { title: string; description: string; kind: string; priority: string; attachmentNote?: string }) => Promise<unknown>;
  onExit: () => void;
  notify: (msg: string) => void;
}

const REQUEST_BADGE: Record<string, string> = {
  'Under Review': 'bg-amber-50 text-amber-800 border-amber-200',
  Planned: 'bg-blue-50 text-blue-700 border-blue-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const ClientPortalView: React.FC<ClientPortalViewProps> = ({
  portal,
  appName,
  onSubmitRequest,
  onExit,
  notify,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<'Feature' | 'Bug' | 'Change'>('Feature');
  const [priority, setPriority] = useState<'Urgent' | 'High' | 'Medium' | 'Low'>('Medium');
  const [attachmentNote, setAttachmentNote] = useState('');
  const [inCall, setInCall] = useState(false);

  return (
    <div className="min-h-screen notebook-paper text-[#17191E]">
      <header className="sticky top-0 z-20 border-b border-[#E5E2D9] bg-[#F7F6F2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <KinBrand variant="icon" className="h-8 w-8 rounded-lg" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm sm:text-base">{portal.title}</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                  CLIENT PORTAL · {portal.clientAccessId}
                </span>
                <span className="rounded-full bg-[#5267FF]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#5267FF]">
                  ● Live Sync
                </span>
              </div>
              <div className="text-[11px] text-[#555D70]">{appName} Read-Only Stakeholder Edition</div>
            </div>
          </div>
          <button type="button" onClick={onExit} className="kin-btn-ghost text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Leave Portal
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* Progress Overview + Direct Call Card */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="notebook-sheet p-5 space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#5267FF]">Live Project Overview</span>
                <h1 className="text-2xl font-bold text-[#17191E]">{portal.title}</h1>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-xs font-medium text-emerald-800">
                {portal.buildStatus}
              </span>
            </div>
            <p className="text-sm text-[#4B5263]">{portal.description}</p>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
                <span>Milestone Completion</span>
                <span className="font-mono font-bold text-[#5267FF]">{portal.progressPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE7DE]">
                <div className="h-full rounded-full bg-[#5267FF] transition-all" style={{ width: `${portal.progressPct}%` }} />
              </div>
            </div>

            {/* Public Milestones / Tasks */}
            <div className="space-y-2 pt-2">
              <div className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">
                Active Milestones ({portal.tasks.length})
              </div>
              {portal.tasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#D5D1C5] p-6 text-center text-xs text-[#6B7280]">
                  No public milestones published yet. Tasks created by the team will appear here live.
                </div>
              ) : (
                portal.tasks.map(t => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8E5DC] bg-[#FAF9F5] px-3.5 py-2.5 text-sm">
                    <div className="flex items-center gap-2.5">
                      {t.status === 'done' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock className="h-4 w-4 text-[#5267FF] shrink-0" />
                      )}
                      <span className="font-mono text-xs text-[#6B7280]">{t.key}</span>
                      <span className="font-medium">{t.title}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] border border-[#E5E2D9]">
                        {t.stage}
                      </span>
                      <span className="font-mono text-[11px] text-[#555D70]">Due {t.dueDate}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right: Direct Call Room + Team + Sticky Notes */}
          <div className="space-y-5 lg:col-span-4">
            <div className="notebook-sheet border-[#5267FF]/30 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#17191E]">
                <Video className="h-4 w-4 text-[#5267FF]" /> Direct Team Call Room
              </div>
              <p className="text-xs text-[#555D70]">
                Connect directly with your project team for walkthroughs, reviews, or quick syncs.
              </p>
              <div className="rounded-md bg-[#F7F6F2] px-3 py-2 font-mono text-[11px] text-[#374151]">
                Room: {portal.meetingRoomUrl}
              </div>
              <button
                type="button"
                className={inCall ? 'kin-btn !bg-rose-600 !border-rose-600 w-full' : 'kin-btn-primary w-full'}
                onClick={() => {
                  if (!inCall && /^https?:\/\//i.test(portal.meetingRoomUrl)) {
                    window.open(portal.meetingRoomUrl, '_blank', 'noopener,noreferrer');
                  }
                  setInCall(v => !v);
                  notify(inCall ? 'Left meeting room' : `Joined live call room ${portal.meetingRoomUrl}`);
                }}
              >
                <PhoneCall className="h-4 w-4" />
                {inCall ? 'Leave Live Call' : 'Start / Join Team Call'}
              </button>
            </div>

            <div className="notebook-sheet p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                <Users className="h-3.5 w-3.5" /> Assigned Project Team
              </div>
              {portal.team.map(m => (
                <div key={m.name} className="flex items-center justify-between text-xs">
                  <span className="font-semibold">@{m.name}</span>
                  <span className="rounded-full bg-[#F1EFE8] px-2 py-0.5 font-mono text-[10.5px] text-[#374151]">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-4 space-y-2.5 shadow-xs">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-amber-900">
                <StickyNote className="h-3.5 w-3.5" /> Timeline Sticky Notes
              </div>
              {portal.updates.slice(0, 4).map(u => (
                <div key={u.id} className="border-t border-amber-200/70 pt-2 text-xs text-amber-950">
                  <p>{u.text}</p>
                  <div className="mt-0.5 font-mono text-[10px] text-amber-800/80">
                    — @{u.author} · {new Date(u.at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Client Feature Request & Feedback Pad */}
        <section className="notebook-sheet p-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            className="space-y-3 lg:col-span-5"
            onSubmit={async e => {
              e.preventDefault();
              try {
                await onSubmitRequest({ title, description, kind, priority, attachmentNote });
                setTitle('');
                setDescription('');
                setAttachmentNote('');
                notify('Feature request added to the project notebook!');
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-[#17191E]">
              <Lightbulb className="h-4 w-4 text-[#5267FF]" /> Feature Request &amp; Feedback Pad
            </h2>
            <p className="text-xs text-[#555D70]">
              Submit new feature ideas, change requests, or bug reports directly to the team&apos;s backlog.
            </p>
            <input
              className="kin-input"
              placeholder="Request title (e.g. Export weekly PDF digest)"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <select className="kin-input text-xs" value={kind} onChange={e => setKind(e.target.value as 'Feature' | 'Bug' | 'Change')}>
                <option value="Feature">Feature Request</option>
                <option value="Change">Change Idea</option>
                <option value="Bug">Bug Report</option>
              </select>
              <select className="kin-input text-xs" value={priority} onChange={e => setPriority(e.target.value as 'Urgent' | 'High' | 'Medium' | 'Low')}>
                <option value="Urgent">Urgent Priority</option>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>
            </div>
            <textarea
              className="kin-input min-h-[84px]"
              placeholder="Describe what you need and why it helps..."
              value={description}
              onChange={e => setDescription(e.target.value)}
              required
            />
            <div className="relative">
              <Paperclip className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#9CA3AF]" />
              <input
                className="kin-input pl-8 text-xs"
                placeholder="Attachment URL / Figma link / screenshot note (optional)"
                value={attachmentNote}
                onChange={e => setAttachmentNote(e.target.value)}
              />
            </div>
            <button type="submit" className="kin-btn-primary w-full">
              <Send className="h-3.5 w-3.5" /> Submit Request to Team
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            <div className="font-mono text-xs font-semibold uppercase text-[#6B7280]">
              Submitted Requests &amp; Live Status ({portal.featureRequests.length})
            </div>
            {portal.featureRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D5D1C5] p-8 text-center text-xs text-[#6B7280]">
                No client requests submitted yet. Use the feedback pad on the left to add one.
              </div>
            ) : (
              portal.featureRequests.map(r => (
                <div key={r.id} className="rounded-xl border border-[#E5E2D9] bg-[#FAF9F5] p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{r.title}</span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] border border-[#E5E2D9]">
                        {r.kind} · {r.priority}
                      </span>
                    </div>
                    <span className={`kin-badge border ${REQUEST_BADGE[r.status] || ''}`}>
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#4B5263]">{r.description}</p>
                  {r.attachmentNote && (
                    <div className="font-mono text-[11px] text-[#5267FF]">📎 {r.attachmentNote}</div>
                  )}
                  {r.teamReply && (
                    <div className="mt-1.5 rounded-md bg-white px-3 py-1.5 text-xs text-[#17191E] border border-[#E5E2D9]">
                      <strong>Team note:</strong> {r.teamReply}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
