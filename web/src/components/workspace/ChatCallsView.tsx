import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Hash,
  Mic,
  Monitor,
  PhoneOff,
  Plus,
  Send,
  Shield,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api } from '../../lib/kinApi';

const VideoTile: React.FC<{ stream: MediaStream; muted: boolean; label: string }> = ({ stream, muted, label }) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <div className="relative overflow-hidden rounded-lg bg-[#17191E] aspect-video">
      <video ref={ref} autoPlay playsInline muted={muted} className="h-full w-full object-cover" />
      <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white">
        {label}
      </span>
    </div>
  );
};

export const ChatCallsView: React.FC = () => {
  const {
    user,
    activeGroup,
    activeChannelId,
    selectChannel,
    messages,
    sendMessage,
    callChannelId,
    callVideos,
    turnEnabled,
    joinCall,
    shareScreen,
    hangupCall,
    refreshAll,
    notify,
  } = useKin();

  const [draft, setDraft] = useState('');
  const [newChannel, setNewChannel] = useState('');
  const [inviteFriend, setInviteFriend] = useState('');
  const [showMembers, setShowMembers] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!activeGroup || !user) {
    return (
      <div className="kin-card p-8 text-center text-sm text-[#555D70]">
        Select or create a group in the sidebar to open live channels and WebRTC calls.
      </div>
    );
  }

  const isOwner = activeGroup.owner === user.id;
  const groupTitle =
    activeGroup.type === 'dm'
      ? '@' + activeGroup.members.filter(m => m !== user.id).map(m => activeGroup.names[m]).join(', ')
      : activeGroup.name;

  return (
    <div className="flex h-[calc(100vh-7.5rem)] min-h-[520px] flex-col gap-3">
      {/* Channel & Call Header */}
      <div className="kin-card p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <h1 className="text-base font-bold text-[#17191E] mr-2">{groupTitle}</h1>
            {activeGroup.channels.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => selectChannel(c.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-xs transition ${
                  c.id === activeChannelId
                    ? 'bg-[#5267FF] text-white'
                    : 'bg-[#F1F3F8] text-[#374151] hover:bg-[#E4E7EE]'
                }`}
              >
                <Hash className="h-3 w-3" /> {c.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {callChannelId ? (
              <>
                <button
                  type="button"
                  onClick={() => hangupCall()}
                  className="kin-btn !bg-rose-600 !border-rose-600 !py-1.5 text-xs"
                >
                  <PhoneOff className="h-3.5 w-3.5" /> Leave Call
                </button>
                <button
                  type="button"
                  onClick={() => shareScreen().catch(err => notify((err as Error).message))}
                  className="kin-btn-ghost !py-1.5 text-xs"
                >
                  <Monitor className="h-3.5 w-3.5" /> Share Screen
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => joinCall(false).catch(err => notify((err as Error).message))}
                  className="kin-btn-ghost !py-1.5 text-xs"
                >
                  <Mic className="h-3.5 w-3.5 text-[#5267FF]" /> Voice
                </button>
                <button
                  type="button"
                  onClick={() => joinCall(true).catch(err => notify((err as Error).message))}
                  className="kin-btn-ghost !py-1.5 text-xs"
                >
                  <Video className="h-3.5 w-3.5 text-[#5267FF]" /> Video
                </button>
              </>
            )}

            <button
              type="button"
              onClick={async () => {
                const exp = await api(`/chat/groups/${activeGroup.id}/export`);
                const blob = new Blob([JSON.stringify(exp, null, 2)], { type: 'application/json' });
                const u = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = u;
                a.download = `${activeGroup.name.toLowerCase().replace(/\W+/g, '-')}-export.json`;
                a.click();
                URL.revokeObjectURL(u);
                notify('Transcript exported');
              }}
              className="kin-btn-ghost !py-1.5 text-xs"
              title="Export group messages JSON"
            >
              <Download className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowMembers(v => !v)}
              className={`kin-btn-ghost !py-1.5 text-xs ${showMembers ? '!border-[#5267FF] !text-[#5267FF]' : ''}`}
            >
              <Users className="h-3.5 w-3.5" /> {activeGroup.members.length}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
          <span>
            Online:{' '}
            {activeGroup.members
              .map(m => `${activeGroup.names[m] || m}${activeGroup.online.includes(m) ? ' ●' : ''}`)
              .join(', ')}
          </span>
          <span className="font-mono text-[11px]">
            {turnEnabled ? 'WebRTC TURN + STUN Ready' : 'WebRTC Mesh (≤6 peers)'}
          </span>
        </div>

        {/* Members, Roles & Moderation Drawer */}
        {showMembers && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#E4E7EE] pt-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] font-semibold uppercase text-[#6B7280]">
                Members &amp; Roles
              </div>
              {activeGroup.members.map(mid => {
                const role = activeGroup.roles?.[mid] || (mid === activeGroup.owner ? 'owner' : 'member');
                return (
                  <div key={mid} className="flex items-center justify-between rounded-md bg-[#F6F7FA] px-2.5 py-1.5 text-xs">
                    <span>
                      <strong>@{activeGroup.names[mid] || mid}</strong>{' '}
                      <span className="font-mono text-[10px] uppercase text-[#5267FF]">({role})</span>
                    </span>
                    {isOwner && mid !== user.id && activeGroup.type !== 'dm' && (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className="kin-btn-ghost !py-0.5 !px-2 !text-[11px]"
                          onClick={async () => {
                            await api(`/chat/groups/${activeGroup.id}/roles`, 'POST', {
                              userId: mid,
                              role: role === 'moderator' ? 'member' : 'moderator',
                            });
                            await refreshAll();
                          }}
                        >
                          <Shield className="h-3 w-3" /> {role === 'moderator' ? 'Demote' : 'Make Mod'}
                        </button>
                        <button
                          type="button"
                          className="kin-btn-ghost !py-0.5 !px-2 !text-[11px] !text-rose-600"
                          onClick={async () => {
                            await api(`/chat/groups/${activeGroup.id}/kick`, 'POST', { userId: mid });
                            await refreshAll();
                            notify('Member removed');
                          }}
                        >
                          Kick
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {activeGroup.type !== 'dm' && (
              <div className="space-y-2">
                <form
                  className="flex gap-1.5"
                  onSubmit={async e => {
                    e.preventDefault();
                    if (!newChannel.trim()) return;
                    await api(`/chat/groups/${activeGroup.id}/channels`, 'POST', { name: newChannel });
                    setNewChannel('');
                    await refreshAll();
                  }}
                >
                  <input
                    className="kin-input !py-1.5 !text-xs"
                    placeholder="New channel name (e.g. sprint-review)"
                    value={newChannel}
                    onChange={e => setNewChannel(e.target.value)}
                  />
                  <button type="submit" className="kin-btn shrink-0 !py-1.5 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Channel
                  </button>
                </form>

                <form
                  className="flex gap-1.5"
                  onSubmit={async e => {
                    e.preventDefault();
                    if (!inviteFriend.trim()) return;
                    try {
                      await api(`/chat/groups/${activeGroup.id}/members`, 'POST', { username: inviteFriend });
                      setInviteFriend('');
                      await refreshAll();
                      notify('Friend added to group');
                    } catch (err) {
                      notify((err as Error).message);
                    }
                  }}
                >
                  <input
                    className="kin-input !py-1.5 !text-xs"
                    placeholder="Add friend by username..."
                    value={inviteFriend}
                    onChange={e => setInviteFriend(e.target.value)}
                  />
                  <button type="submit" className="kin-btn-ghost shrink-0 !py-1.5 text-xs">
                    <UserPlus className="h-3.5 w-3.5" /> Add
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live WebRTC Video Grid */}
      {callVideos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {callVideos.map(v => (
            <VideoTile
              key={v.id}
              stream={v.stream}
              muted={v.muted}
              label={activeGroup.names[v.id] || (v.id === user.id ? 'You' : v.id)}
            />
          ))}
        </div>
      )}

      {/* Live SSE Message Feed */}
      <div className="kin-card flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="py-10 text-center text-sm text-[#6B7280]">
            No messages in this channel yet. Mention <code className="font-mono text-[#5267FF]">@agent</code> or run{' '}
            <code className="font-mono text-[#5267FF]">/poll</code> or <code className="font-mono text-[#5267FF]">/standup</code>.
          </div>
        )}
        {messages.map(m => (
          <div
            key={m.id}
            className={`rounded-lg px-3 py-2 text-sm ${
              m.bot ? 'border-l-4 border-[#5267FF] bg-[#5267FF]/6' : 'bg-[#F8F9FC]'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`font-mono text-xs font-semibold ${m.bot ? 'text-[#5267FF]' : 'text-[#17191E]'}`}>
                {m.bot ? `⚡ ${m.author}` : `@${m.author}`}
              </span>
              <span className="font-mono text-[10px] text-[#9CA3AF]">
                {new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <p className="mt-0.5 whitespace-pre-wrap break-words text-[#1F2430]">{m.text}</p>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Quick Commands + Message Composer */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            '@Tasky add Ship sprint build 5pm',
            '@RollCall in',
            '@Wiki What are the workspace rules?',
            '@Shield log',
            '@Butler standup',
            '@Pilot status',
            '/poll Sprint focus? | Bugs | Features | Docs',
          ].map(cmd => (
            <button
              key={cmd}
              type="button"
              onClick={() => setDraft(cmd)}
              className="rounded-full border border-[#E4E7EE] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#555D70] hover:border-[#5267FF] hover:text-[#5267FF]"
            >
              {cmd}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={async e => {
            e.preventDefault();
            const t = draft.trim();
            if (!t) return;
            try {
              await sendMessage(t);
              setDraft('');
            } catch (err) {
              notify((err as Error).message);
            }
          }}
        >
          <input
            className="kin-input"
            placeholder="Message, @agent question, or /command..."
            value={draft}
            onChange={e => setDraft(e.target.value)}
            maxLength={2000}
          />
          <button type="submit" className="kin-btn-primary shrink-0">
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
