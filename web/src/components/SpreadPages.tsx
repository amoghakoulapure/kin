import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mic,
  Monitor,
  PhoneOff,
  Play,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { SPREADS } from '../config/spreads';
import { useKin } from '../context/KinContext';
import { api, DossierEntry } from '../lib/kinApi';
import { AudioEngine } from '../lib/AudioEngine';
import { KinBrand } from './KinBrand';

interface SpreadPageProps {
  spreadIndex: number;
  onJumpSpread?: (idx: number) => void;
  compact?: boolean;
}

const PageHeader: React.FC<{ spreadIndex: number; compact?: boolean }> = ({ spreadIndex, compact }) => {
  const s = SPREADS[spreadIndex] || SPREADS[0];
  const [showStory, setShowStory] = useState(false);

  return (
    <header className="mb-3 border-b border-[#231F1D]/15 pb-2.5">
      <div className="flex items-center justify-between text-[#8C5A3C] font-mono text-[9.5px] uppercase tracking-[0.16em]">
        <span>
          {s.chapterNumeral} · {s.phaseName}
        </span>
        <span>{s.timeLabel}</span>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <h2 className="folio-heading" style={compact ? { fontSize: '26px' } : undefined}>
          {s.title}
        </h2>
        <button
          type="button"
          className="folio-btn-ghost shrink-0 !py-0.5 !px-1.5 !text-[9px]"
          onClick={() => {
            AudioEngine.playFolioClick();
            setShowStory(v => !v);
          }}
        >
          {showStory ? 'Hide Note' : 'Colophon'}
        </button>
      </div>
      {showStory ? (
        <div className="mt-2 space-y-1.5">
          <p className="folio-body folio-dropcap !text-[13.5px] !leading-[1.65]">{s.dropCapLead}</p>
          <p className="folio-body !text-[12.5px] !leading-[1.55] text-[#231F1D]/75">{s.editorialBody}</p>
        </div>
      ) : (
        <p className="mt-1 font-serif italic text-[12.5px] leading-snug text-[#231F1D]/70">
          {s.subtitle}
        </p>
      )}
    </header>
  );
};

/* ============================================================================
   SPREAD 1 — DAWN (05:42 AM): Auth, Revocable Sessions, Friends, Groups, Roles
   ============================================================================ */
const DawnKinshipPage: React.FC<{ onJumpSpread?: (i: number) => void }> = ({ onJumpSpread }) => {
  const {
    user,
    offlinePreview,
    social,
    groups,
    activeGroupId,
    selectGroup,
    login,
    register,
    logout,
    refreshAll,
    notify,
  } = useKin();

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'reset'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [verifyEmailAddr, setVerifyEmailAddr] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [emailDevCode, setEmailDevCode] = useState<string | null>(null);

  const [subTab, setSubTab] = useState<'circles' | 'friends' | 'safety'>('circles');
  const [friendInput, setFriendInput] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState('');
  const [blockUser, setBlockUser] = useState('');
  const [reportReason, setReportReason] = useState('');

  if (!user) {
    return (
      <div className="space-y-3">
        <div className="folio-card space-y-2.5">
          <div className="flex items-center justify-between">
            <KinBrand variant="wordmark" tone="ink" className="h-5 w-auto" />
            <div className="flex gap-1">
              {(['login', 'register', 'reset'] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    AudioEngine.playFolioClick();
                    setAuthTab(t);
                  }}
                  className={authTab === t ? 'folio-btn !py-0.5 !px-2 !text-[9px]' : 'folio-btn-ghost !py-0.5 !px-2 !text-[9px]'}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {offlinePreview && (
            <div className="border border-[#8C5A3C]/30 bg-[#8C5A3C]/10 px-2.5 py-1.5 text-[11px] font-serif text-[#231F1D]">
              Start <code className="font-mono text-[10px]">node run-all.js</code> on port 8080 to sign in live, or turn the spreads to inspect the full 3D folio.
            </div>
          )}

          {authTab !== 'reset' ? (
            <form
              className="space-y-2"
              onSubmit={async e => {
                e.preventDefault();
                AudioEngine.playFolioClick();
                try {
                  if (authTab === 'login') await login(username, password);
                  else await register(username, password, email);
                  setPassword('');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input
                className="folio-input"
                placeholder="Username (3–20 lowercase, digits, _)"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
              />
              {authTab === 'register' && (
                <input
                  className="folio-input"
                  type="email"
                  placeholder="Email (optional, for verification)"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              )}
              <input
                className="folio-input"
                type="password"
                placeholder="Password (8+ characters)"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
              <button type="submit" className="folio-btn w-full">
                <Lock className="h-3 w-3" />
                {authTab === 'login' ? 'Enter Kin' : 'Create Account'}
              </button>
            </form>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-1.5">
                <input
                  className="folio-input"
                  placeholder="Username to reset"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                />
                <button
                  type="button"
                  className="folio-btn shrink-0"
                  onClick={async () => {
                    try {
                      const r = await api<{ devCode?: string; message: string }>('/auth/reset/request', 'POST', { username });
                      setIssuedCode(r.devCode || null);
                      notify(r.devCode ? `Reset code: ${r.devCode}` : r.message);
                    } catch (err) {
                      notify((err as Error).message);
                    }
                  }}
                >
                  Code
                </button>
              </div>
              {issuedCode && (
                <div className="font-mono text-[10px] text-[#8C5A3C]">
                  Dev reset code: <strong>{issuedCode}</strong>
                </div>
              )}
              <input
                className="folio-input"
                placeholder="Reset code"
                value={resetCode}
                onChange={e => setResetCode(e.target.value)}
              />
              <input
                className="folio-input"
                type="password"
                placeholder="New password (8+ chars)"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="folio-btn w-full"
                onClick={async () => {
                  try {
                    await api('/auth/reset/confirm', 'POST', { username, code: resetCode, password });
                    notify('Password updated & old sessions revoked. Sign in now.');
                    setAuthTab('login');
                    setPassword('');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Confirm Reset
              </button>
            </div>
          )}
        </div>

        <p className="folio-body folio-dropcap !text-[13.5px] !leading-[1.68]">
          {SPREADS[0].dropCapLead}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Signed-in identity & revocable session controls */}
      <div className="folio-card flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-2">
          <KinBrand variant="mark" tone="ink" className="h-4 w-4" />
          <span className="font-serif text-[13px] font-medium">@{user.name}</span>
          {user.emailVerified && (
            <span className="rounded bg-[#4D6E53]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#2F4A34]">
              VERIFIED
            </span>
          )}
        </div>
        <div className="flex gap-1">
          <button type="button" className="folio-btn-ghost !py-0.5 !px-1.5 !text-[9px]" onClick={() => logout(false)}>
            <LogOut className="h-2.5 w-2.5" /> Out
          </button>
          <button
            type="button"
            className="folio-btn-ghost !py-0.5 !px-1.5 !text-[9px] !border-[#8C5A3C]/50 !text-[#8C5A3C]"
            onClick={() => logout(true)}
            title="Revoke all sessions everywhere"
          >
            Revoke All
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-1">
        {(['circles', 'friends', 'safety'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => {
              AudioEngine.playFolioClick();
              setSubTab(t);
            }}
            className={subTab === t ? 'folio-btn flex-1 !py-1 !text-[9.5px]' : 'folio-btn-ghost flex-1 !py-1 !text-[9.5px]'}
          >
            {t}
          </button>
        ))}
      </div>

      {subTab === 'circles' && (
        <div className="space-y-2">
          <div className="space-y-1">
            {groups.length === 0 && (
              <p className="font-serif italic text-[12px] text-[#231F1D]/60">No groups yet. Create your first circle below.</p>
            )}
            {groups.map(g => {
              const title = g.type === 'dm' ? '@' + g.members.filter(m => m !== user.id).map(m => g.names[m]).join(', ') : g.name;
              const isSelected = g.id === activeGroupId;
              return (
                <div
                  key={g.id}
                  className={`folio-card flex items-center justify-between !py-1.5 ${isSelected ? '!border-[#8C5A3C] !bg-[#8C5A3C]/8' : ''}`}
                >
                  <button
                    type="button"
                    className="text-left font-serif text-[13px] hover:underline"
                    onClick={() => {
                      selectGroup(g.id);
                      onJumpSpread?.(1);
                    }}
                  >
                    <strong>{title}</strong>
                    <span className="ml-1.5 font-mono text-[9.5px] text-[#231F1D]/55">
                      {g.type === 'pod' ? 'POD' : `${g.members.length} kin`}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="folio-btn-ghost !py-0.5 !px-1.5 !text-[9px]"
                    onClick={() => {
                      selectGroup(g.id);
                      onJumpSpread?.(1);
                    }}
                  >
                    Open →
                  </button>
                </div>
              );
            })}
          </div>

          <form
            className="folio-card space-y-1.5"
            onSubmit={async e => {
              e.preventDefault();
              try {
                const g = await api<{ id: string }>('/chat/groups', 'POST', {
                  name: groupName,
                  members: groupMembers.split(',').map(s => s.trim()).filter(Boolean),
                });
                setGroupName('');
                setGroupMembers('');
                await refreshAll();
                selectGroup(g.id);
                notify('Group created');
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#8C5A3C]">New Circle</div>
            <input
              className="folio-input"
              placeholder="Group name (e.g. Studio Pod)"
              value={groupName}
              onChange={e => setGroupName(e.target.value)}
              required
            />
            <input
              className="folio-input"
              placeholder="Friends, comma separated (optional)"
              value={groupMembers}
              onChange={e => setGroupMembers(e.target.value)}
            />
            <button type="submit" className="folio-btn w-full !py-1">
              <Plus className="h-3 w-3" /> Create Group
            </button>
          </form>
        </div>
      )}

      {subTab === 'friends' && (
        <div className="space-y-2">
          {social.incoming.map(u => (
            <div key={u.id} className="folio-card flex items-center justify-between !py-1.5">
              <span className="text-[12.5px]">@{u.name} wants to connect</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="folio-btn !py-0.5 !px-2 !text-[9px]"
                  onClick={async () => {
                    await api('/social/friends/respond', 'POST', { userId: u.id, accept: true });
                    await refreshAll();
                  }}
                >
                  Accept
                </button>
                <button
                  type="button"
                  className="folio-btn-ghost !py-0.5 !px-2 !text-[9px]"
                  onClick={async () => {
                    await api('/social/friends/respond', 'POST', { userId: u.id, accept: false });
                    await refreshAll();
                  }}
                >
                  Decline
                </button>
              </div>
            </div>
          ))}

          {social.friends.map(u => (
            <div key={u.id} className="folio-card flex items-center justify-between !py-1.5">
              <span className="text-[12.5px] font-medium">@{u.name}</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="folio-btn-ghost !py-0.5 !px-1.5 !text-[9px]"
                  onClick={async () => {
                    const g = await api<{ id: string }>('/chat/dm', 'POST', { username: u.name });
                    await refreshAll();
                    selectGroup(g.id);
                    onJumpSpread?.(1);
                  }}
                >
                  DM
                </button>
                <button
                  type="button"
                  className="folio-btn-ghost !py-0.5 !px-1.5 !text-[9px] !text-[#8C5A3C]"
                  onClick={async () => {
                    await api('/social/block', 'POST', { userId: u.id });
                    await refreshAll();
                    notify(`Blocked @${u.name}`);
                  }}
                >
                  Block
                </button>
              </div>
            </div>
          ))}

          {social.outgoing.map(u => (
            <div key={u.id} className="text-[11.5px] italic text-[#231F1D]/65">
              @{u.name} (request pending)
            </div>
          ))}

          <form
            className="flex gap-1.5"
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api('/social/friends/request', 'POST', { username: friendInput });
                setFriendInput('');
                await refreshAll();
                notify('Friend request sent');
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <input
              className="folio-input"
              placeholder="Add friend by username"
              value={friendInput}
              onChange={e => setFriendInput(e.target.value)}
              required
            />
            <button type="submit" className="folio-btn shrink-0">
              Add
            </button>
          </form>
        </div>
      )}

      {subTab === 'safety' && (
        <div className="space-y-2">
          {/* Email verification (IMPROVE Step 4) */}
          <div className="folio-card space-y-1.5">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#8C5A3C]">
              Email Verification
            </div>
            <div className="flex gap-1">
              <input
                className="folio-input"
                placeholder={user.email || 'you@domain.edu'}
                value={verifyEmailAddr}
                onChange={e => setVerifyEmailAddr(e.target.value)}
              />
              <button
                type="button"
                className="folio-btn shrink-0 !text-[9px]"
                onClick={async () => {
                  try {
                    const r = await api<{ devCode?: string }>('/auth/email/request', 'POST', { email: verifyEmailAddr || user.email });
                    setEmailDevCode(r.devCode || null);
                    notify(r.devCode ? `Code: ${r.devCode}` : 'Verification code sent');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Send
              </button>
            </div>
            {emailDevCode && (
              <div className="font-mono text-[9.5px] text-[#8C5A3C]">Dev code: {emailDevCode}</div>
            )}
            <div className="flex gap-1">
              <input
                className="folio-input"
                placeholder="Enter verification code"
                value={verifyCode}
                onChange={e => setVerifyCode(e.target.value)}
              />
              <button
                type="button"
                className="folio-btn-ghost shrink-0 !text-[9px]"
                onClick={async () => {
                  try {
                    await api('/auth/email/verify', 'POST', { code: verifyCode });
                    setVerifyCode('');
                    notify('Email verified');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Verify
              </button>
            </div>
          </div>

          {/* Block / Report (IMPROVE Step 5) */}
          <div className="folio-card space-y-1.5">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#8C5A3C]">
              Block & Report
            </div>
            <input
              className="folio-input"
              placeholder="Username"
              value={blockUser}
              onChange={e => setBlockUser(e.target.value)}
            />
            <input
              className="folio-input"
              placeholder="Report reason (optional for block)"
              value={reportReason}
              onChange={e => setReportReason(e.target.value)}
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                className="folio-btn-ghost flex-1 !text-[9px]"
                onClick={async () => {
                  try {
                    await api('/social/block', 'POST', { username: blockUser });
                    setBlockUser('');
                    await refreshAll();
                    notify('User blocked');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Block
              </button>
              <button
                type="button"
                className="folio-btn flex-1 !text-[9px]"
                onClick={async () => {
                  try {
                    await api('/social/report', 'POST', { username: blockUser, reason: reportReason || 'Abuse report' });
                    setReportReason('');
                    notify('Report recorded');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                <Shield className="h-2.5 w-2.5" /> Report
              </button>
            </div>
            {social.blocked.length > 0 && (
              <div className="pt-1 space-y-1">
                {social.blocked.map(b => (
                  <div key={b.id} className="flex items-center justify-between text-[11px]">
                    <span>Blocked: @{b.name}</span>
                    <button
                      type="button"
                      className="folio-btn-ghost !py-0 !px-1.5 !text-[8.5px]"
                      onClick={async () => {
                        await api('/social/unblock', 'POST', { userId: b.id });
                        await refreshAll();
                      }}
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   SPREAD 2 — HIGH NOON (12:15 PM): Channels, Live SSE Chat, WebRTC Mesh Calls
   ============================================================================ */
const NoonRoomsPage: React.FC = () => {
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
  const [newCh, setNewCh] = useState('');
  const [showRoles, setShowRoles] = useState(false);

  if (!user) {
    return (
      <div className="space-y-3">
        <p className="folio-body folio-dropcap !text-[14px]">{SPREADS[1].dropCapLead}</p>
        <div className="folio-card font-serif italic text-[12.5px] text-[#231F1D]/75">
          Sign in on Spread I (Dawn) to open live channels, summon @agents, invoke /poll or /standup, and start WebRTC calls.
        </div>
      </div>
    );
  }

  if (!activeGroup) {
    return (
      <div className="folio-card font-serif italic text-[13px] text-[#231F1D]/75">
        Select or create a group on Spread I (Dawn) to step into a living room.
      </div>
    );
  }

  const isOwner = activeGroup.owner === user.id;

  return (
    <div className="flex flex-col gap-2">
      {/* Channels + Call Controls */}
      <div className="folio-card space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div className="flex flex-wrap items-center gap-1">
            <strong className="font-serif text-[13px] mr-1">{activeGroup.name}</strong>
            {activeGroup.channels.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  AudioEngine.playFolioClick();
                  selectChannel(c.id);
                }}
                className={c.id === activeChannelId ? 'folio-btn !py-0.5 !px-1.5 !text-[9px]' : 'folio-btn-ghost !py-0.5 !px-1.5 !text-[9px]'}
              >
                #{c.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="folio-btn-ghost !py-0.5 !px-1.5 !text-[8.5px]"
            onClick={() => setShowRoles(v => !v)}
          >
            <Users className="h-2.5 w-2.5" /> {activeGroup.members.length}
          </button>
        </div>

        {/* WebRTC Call Controls (up to 6 peers, ephemeral TURN ready) */}
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {callChannelId ? (
            <>
              <button type="button" className="folio-btn !bg-[#8C5A3C] !border-[#8C5A3C] !py-0.5 !px-2 !text-[9px]" onClick={() => hangupCall()}>
                <PhoneOff className="h-2.5 w-2.5" /> Leave
              </button>
              <button
                type="button"
                className="folio-btn-ghost !py-0.5 !px-2 !text-[9px]"
                onClick={() => shareScreen().catch(err => notify((err as Error).message))}
              >
                <Monitor className="h-2.5 w-2.5" /> Share Screen
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="folio-btn-ghost !py-0.5 !px-2 !text-[9px]"
                onClick={() => joinCall(false).catch(err => notify((err as Error).message))}
              >
                <Mic className="h-2.5 w-2.5" /> Voice
              </button>
              <button
                type="button"
                className="folio-btn-ghost !py-0.5 !px-2 !text-[9px]"
                onClick={() => joinCall(true).catch(err => notify((err as Error).message))}
              >
                <Video className="h-2.5 w-2.5" /> Video
              </button>
            </>
          )}
          <span className="ml-auto font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#231F1D]/55">
            {turnEnabled ? 'TURN Active' : 'STUN Mesh (≤6)'}
          </span>
        </div>

        {/* Optional Member Roles & Kick Drawer (IMPROVE Step 5) */}
        {showRoles && (
          <div className="border-t border-[#231F1D]/10 pt-1.5 space-y-1">
            {activeGroup.members.map(mid => {
              const role = activeGroup.roles?.[mid] || (mid === activeGroup.owner ? 'owner' : 'member');
              const online = activeGroup.online.includes(mid);
              return (
                <div key={mid} className="flex items-center justify-between text-[11px]">
                  <span>
                    {activeGroup.names[mid] || mid} {online && <span className="text-[#4D6E53]">●</span>}{' '}
                    <span className="font-mono text-[8.5px] uppercase text-[#8C5A3C]">({role})</span>
                  </span>
                  {isOwner && mid !== user.id && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className="folio-btn-ghost !py-0 !px-1 !text-[8.5px]"
                        onClick={async () => {
                          await api(`/chat/groups/${activeGroup.id}/roles`, 'POST', {
                            userId: mid,
                            role: role === 'moderator' ? 'member' : 'moderator',
                          });
                          await refreshAll();
                        }}
                      >
                        {role === 'moderator' ? 'Demote' : 'Mod'}
                      </button>
                      <button
                        type="button"
                        className="folio-btn-ghost !py-0 !px-1 !text-[8.5px] !text-[#8C5A3C]"
                        onClick={async () => {
                          await api(`/chat/groups/${activeGroup.id}/kick`, 'POST', { userId: mid });
                          await refreshAll();
                        }}
                      >
                        Kick
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            <form
              className="flex gap-1 pt-1"
              onSubmit={async e => {
                e.preventDefault();
                if (!newCh.trim()) return;
                await api(`/chat/groups/${activeGroup.id}/channels`, 'POST', { name: newCh });
                setNewCh('');
                await refreshAll();
              }}
            >
              <input className="folio-input !py-0.5 !text-[11px]" placeholder="Add #channel" value={newCh} onChange={e => setNewCh(e.target.value)} />
              <button type="submit" className="folio-btn !py-0.5 !px-2 !text-[9px]">+</button>
            </form>
          </div>
        )}
      </div>

      {/* Live WebRTC video stream tiles */}
      {callVideos.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5">
          {callVideos.map(v => (
            <VideoTile key={v.id} stream={v.stream} muted={v.muted} />
          ))}
        </div>
      )}

      {/* Live Message Transcript */}
      <div className="folio-card folio-scroll h-[225px] overflow-y-auto space-y-1.5 !bg-[#FAF6EE]/80">
        {messages.length === 0 && (
          <p className="font-serif italic text-[12px] text-[#231F1D]/55">
            Quiet room. Try posting a note, <code className="font-mono text-[10px]">@helper track: item</code>, or <code className="font-mono text-[10px]">/poll Q | A | B</code>.
          </p>
        )}
        {messages.map(m => (
          <div key={m.id} className={`text-[12.5px] leading-snug ${m.bot ? 'border-l-2 border-[#8C5A3C] pl-2' : ''}`}>
            <span className={`font-mono text-[10px] mr-1.5 ${m.bot ? 'text-[#8C5A3C] font-semibold' : 'text-[#231F1D]/70'}`}>
              {m.author}
            </span>
            <span className="whitespace-pre-wrap break-words font-serif">{m.text}</span>
          </div>
        ))}
      </div>

      {/* Composer */}
      <form
        className="flex gap-1.5"
        onSubmit={async e => {
          e.preventDefault();
          const t = draft.trim();
          if (!t) return;
          try {
            AudioEngine.playFolioClick();
            await sendMessage(t);
            setDraft('');
          } catch (err) {
            notify((err as Error).message);
          }
        }}
      >
        <input
          className="folio-input"
          placeholder="Write message, @agent, or /command..."
          value={draft}
          onChange={e => setDraft(e.target.value)}
          maxLength={2000}
        />
        <button type="submit" className="folio-btn shrink-0">
          <Send className="h-3 w-3" />
        </button>
      </form>
    </div>
  );
};

const VideoTile: React.FC<{ stream: MediaStream; muted: boolean }> = ({ stream, muted }) => {
  const ref = React.useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className="w-full rounded bg-[#231F1D] aspect-video object-cover" />;
};

/* ============================================================================
   SPREAD 3 — GOLDEN HOUR (06:28 PM): Agents, Owner Teach, Log Privacy, Plugins
   ============================================================================ */
const GoldenAgentsPage: React.FC = () => {
  const { user, activeGroup, agents, modelAvailable, plugins, pluginCatalog, refreshGroupModules, notify } = useKin();
  const [tab, setTab] = useState<'agents' | 'plugins'>('agents');
  const [newAgentName, setNewAgentName] = useState('');
  const [teachQ, setTeachQ] = useState<Record<string, string>>({});
  const [teachA, setTeachA] = useState<Record<string, string>>({});
  const [customPlugin, setCustomPlugin] = useState({ name: '', command: '', url: '' });

  if (!user || !activeGroup) {
    return (
      <div className="space-y-3">
        <p className="folio-body folio-dropcap !text-[14px]">{SPREADS[2].dropCapLead}</p>
        <div className="folio-card font-serif italic text-[12.5px] text-[#231F1D]/75">
          Sign in and select a group to train group-owned agents, manage query log privacy, and install signed slash-command plugins.
        </div>
      </div>
    );
  }

  const isOwner = activeGroup.owner === user.id;

  return (
    <div className="space-y-2.5">
      <div className="flex gap-1">
        {(['agents', 'plugins'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => {
              AudioEngine.playFolioClick();
              setTab(t);
            }}
            className={tab === t ? 'folio-btn flex-1 !py-1 !text-[9.5px]' : 'folio-btn-ghost flex-1 !py-1 !text-[9.5px]'}
          >
            {t === 'agents' ? `Agents (${agents.length})` : `Plugins (${plugins.length})`}
          </button>
        ))}
      </div>

      {tab === 'agents' && (
        <div className="space-y-2">
          {agents.map(a => {
            const missed = [...new Set(a.log.filter(l => !l.answered).map(l => l.q))];
            return (
              <div key={a.id} className="folio-card space-y-1.5">
                <div className="flex items-center justify-between">
                  <strong className="font-mono text-[11px] text-[#8C5A3C]">@{a.name}</strong>
                  <span className="font-mono text-[9px] text-[#231F1D]/60">
                    {a.mode} · {a.examples.length} examples
                  </span>
                </div>

                {/* Owner-only Teach Me & Settings (IMPROVE Phase 3.5) */}
                {isOwner && (
                  <div className="space-y-1.5 border-t border-[#231F1D]/10 pt-1.5">
                    <div className="flex gap-1">
                      <select
                        className="folio-input !py-0.5 !text-[11px]"
                        defaultValue={a.mode}
                        onChange={async e => {
                          await api(`/agents/${a.id}`, 'PATCH', { mode: e.target.value });
                          await refreshGroupModules();
                        }}
                      >
                        <option value="builtin">Built-in TF-IDF</option>
                        <option value="model" disabled={!modelAvailable}>
                          Small model {modelAvailable ? '(MODEL_URL)' : '(set MODEL_URL)'}
                        </option>
                      </select>
                      <button
                        type="button"
                        className="folio-btn-ghost shrink-0 !py-0.5 !px-2 !text-[9px]"
                        onClick={async () => {
                          const out = await api<{ jsonl: string }>(`/agents/${a.id}/export`);
                          await navigator.clipboard.writeText(out.jsonl).catch(() => {});
                          notify('Copied JSONL training corpus');
                        }}
                      >
                        <Copy className="h-2.5 w-2.5" /> JSONL
                      </button>
                    </div>

                    {missed.length > 0 && (
                      <div className="text-[10.5px] italic text-[#8C5A3C]">
                        Unanswered: {missed.slice(-2).join(' · ')}
                      </div>
                    )}

                    <form
                      className="space-y-1"
                      onSubmit={async e => {
                        e.preventDefault();
                        try {
                          await api(`/agents/${a.id}/examples`, 'POST', { q: teachQ[a.id] || '', a: teachA[a.id] || '' });
                          setTeachQ(p => ({ ...p, [a.id]: '' }));
                          setTeachA(p => ({ ...p, [a.id]: '' }));
                          await refreshGroupModules();
                          notify(`Taught @${a.name}`);
                        } catch (err) {
                          notify((err as Error).message);
                        }
                      }}
                    >
                      <input
                        className="folio-input !py-0.5 !text-[11px]"
                        placeholder="Teach question..."
                        value={teachQ[a.id] || ''}
                        onChange={e => setTeachQ(p => ({ ...p, [a.id]: e.target.value }))}
                        required
                      />
                      <div className="flex gap-1">
                        <input
                          className="folio-input !py-0.5 !text-[11px]"
                          placeholder="Expected answer..."
                          value={teachA[a.id] || ''}
                          onChange={e => setTeachA(p => ({ ...p, [a.id]: e.target.value }))}
                          required
                        />
                        <button type="submit" className="folio-btn shrink-0 !py-0.5 !px-2 !text-[9px]">
                          Teach
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* User-visible & deletable Agent Logs (IMPROVE Phase 3.5) */}
                <div className="border-t border-[#231F1D]/10 pt-1.5">
                  <div className="flex items-center justify-between text-[9.5px] font-mono text-[#231F1D]/60">
                    <span>{isOwner ? 'Logged queries' : 'Your logged queries'} ({a.log.length})</span>
                    {a.log.length > 0 && (
                      <button
                        type="button"
                        className="text-[#8C5A3C] hover:underline flex items-center gap-0.5"
                        onClick={async () => {
                          await api(`/agents/${a.id}/logs`, 'DELETE');
                          await refreshGroupModules();
                          notify('Deleted agent logs');
                        }}
                      >
                        <Trash2 className="h-2.5 w-2.5" /> Purge
                      </button>
                    )}
                  </div>
                  {a.log.slice(-3).map(l => (
                    <div key={l.id} className="mt-0.5 flex items-center justify-between text-[11px]">
                      <span className="truncate">
                        {l.by}: “{l.q}”
                      </span>
                      <button
                        type="button"
                        className="ml-1 text-[#8C5A3C] text-[10px]"
                        onClick={async () => {
                          await api(`/agents/${a.id}/logs/${l.id}`, 'DELETE');
                          await refreshGroupModules();
                        }}
                        title="Delete log entry"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {isOwner && (
            <form
              className="flex gap-1.5"
              onSubmit={async e => {
                e.preventDefault();
                try {
                  await api(`/agents/group/${activeGroup.id}`, 'POST', { name: newAgentName });
                  setNewAgentName('');
                  await refreshGroupModules();
                  notify('Agent summoned');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input
                className="folio-input"
                placeholder="New agent name (e.g. helper)"
                value={newAgentName}
                onChange={e => setNewAgentName(e.target.value)}
                required
              />
              <button type="submit" className="folio-btn shrink-0">
                <Sparkles className="h-3 w-3" /> Add
              </button>
            </form>
          )}
        </div>
      )}

      {tab === 'plugins' && (
        <div className="space-y-2">
          {plugins.map(p => (
            <div key={p.id} className="folio-card flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10.5px] font-semibold text-[#8C5A3C]">
                  /{p.command} · {p.name}
                </div>
                <div className="text-[11px] font-serif text-[#231F1D]/70">{p.help || p.url}</div>
              </div>
              {isOwner && (
                <button
                  type="button"
                  className="folio-btn-ghost !py-0.5 !px-1.5 !text-[9px]"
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
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(pluginCatalog)
                .filter(([, c]) => !plugins.some(i => i.command === c.command))
                .map(([key, c]) => (
                  <button
                    key={key}
                    type="button"
                    className="folio-btn !text-[9.5px]"
                    onClick={async () => {
                      await api(`/plugins/group/${activeGroup.id}`, 'POST', { key });
                      await refreshGroupModules();
                      notify(`Installed /${c.command}`);
                    }}
                  >
                    + Install {c.name}
                  </button>
                ))}
            </div>
          )}

          {isOwner && (
            <form
              className="folio-card space-y-1.5"
              onSubmit={async e => {
                e.preventDefault();
                try {
                  const res = await api<{ secret: string; command: string }>(`/plugins/group/${activeGroup.id}`, 'POST', customPlugin);
                  setCustomPlugin({ name: '', command: '', url: '' });
                  await refreshGroupModules();
                  notify(`Installed /${res.command} · HMAC secret: ${res.secret.slice(0, 12)}…`);
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#8C5A3C]">
                Custom Signed Plugin (HMAC-SHA256)
              </div>
              <div className="grid grid-cols-2 gap-1">
                <input
                  className="folio-input !text-[11px]"
                  placeholder="Name"
                  value={customPlugin.name}
                  onChange={e => setCustomPlugin(p => ({ ...p, name: e.target.value }))}
                  required
                />
                <input
                  className="folio-input !text-[11px]"
                  placeholder="command"
                  value={customPlugin.command}
                  onChange={e => setCustomPlugin(p => ({ ...p, command: e.target.value }))}
                  required
                />
              </div>
              <input
                className="folio-input !text-[11px]"
                placeholder="http://127.0.0.1:4100/hook"
                value={customPlugin.url}
                onChange={e => setCustomPlugin(p => ({ ...p, url: e.target.value }))}
                required
              />
              <button type="submit" className="folio-btn-ghost w-full !py-1 !text-[9px]">
                Install Custom Plugin
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   SPREAD 4 — DUSK (08:10 PM): Tickets, Sprints, KIN-142 Sim, Pods, Dossier
   ============================================================================ */
const DuskCraftPage: React.FC<{ onJumpSpread?: (i: number) => void }> = ({ onJumpSpread }) => {
  const {
    user,
    activeGroup,
    tickets,
    sprints,
    scenarios,
    attempts,
    pods,
    podQueued,
    podQueueSize,
    dossier,
    selectGroup,
    refreshAll,
    refreshGroupModules,
    refreshWork,
    notify,
  } = useKin();

  const [tab, setTab] = useState<'sim' | 'pods' | 'dossier' | 'tickets' | 'sprints'>('sim');
  const [selectedScenarioId, setSelectedScenarioId] = useState('KIN-142');
  const [simCode, setSimCode] = useState('');
  const [runningSim, setRunningSim] = useState(false);

  const [newTicket, setNewTicket] = useState('');
  const [sprintForm, setSprintForm] = useState({ title: '', brief: '', stipend: '1500' });
  const [podTrack, setPodTrack] = useState('fullstack');
  const [recruiterPreview, setRecruiterPreview] = useState<{ userName: string; entries: DossierEntry[] } | null>(null);

  const activeScenario = scenarios.find(s => s.id === selectedScenarioId) || scenarios[0];

  useEffect(() => {
    if (activeScenario && !simCode) {
      setSimCode(activeScenario.starterCode);
    }
  }, [activeScenario, simCode]);

  if (!user) {
    return (
      <div className="space-y-3">
        <p className="folio-body folio-dropcap !text-[14px]">{SPREADS[3].dropCapLead}</p>
        <div className="folio-card font-serif italic text-[12.5px] text-[#231F1D]/75">
          Sign in on Spread I to run the isolated KIN-142 sandbox, match into a 3-stranger Pod, close tickets, complete sprints, and control your Recruiter Dossier.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* 5-Tab Ledger Selector */}
      <div className="grid grid-cols-5 gap-1">
        {(
          [
            ['sim', 'Sim'],
            ['pods', 'Pods'],
            ['dossier', 'Dossier'],
            ['tickets', 'Tickets'],
            ['sprints', 'Sprints'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              AudioEngine.playFolioClick();
              setTab(k);
            }}
            className={tab === k ? 'folio-btn !px-1 !py-1 !text-[8.5px]' : 'folio-btn-ghost !px-1 !py-1 !text-[8.5px]'}
          >
            {label}
          </button>
        ))}
      </div>

      {/* WORK SIM (KIN-142 Isolated Sandbox — IMPROVE Steps 7 & 8) */}
      {tab === 'sim' && activeScenario && (
        <div className="space-y-2">
          <div className="folio-card space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <select
                className="folio-input !py-0.5 !text-[11px] font-mono"
                value={activeScenario.id}
                onChange={e => {
                  setSelectedScenarioId(e.target.value);
                  const sc = scenarios.find(x => x.id === e.target.value);
                  if (sc) setSimCode(sc.starterCode);
                }}
              >
                {scenarios.map(sc => (
                  <option key={sc.id} value={sc.id}>
                    {sc.title}
                  </option>
                ))}
              </select>
            </div>
            <p className="font-serif text-[11.5px] leading-snug text-[#231F1D]/80">{activeScenario.brief}</p>
            <textarea
              className="folio-input font-mono !text-[10.5px] leading-relaxed h-[108px] resize-none"
              value={simCode}
              onChange={e => setSimCode(e.target.value)}
              spellCheck={false}
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] text-[#231F1D]/60">
                <Code2 className="inline h-3 w-3 mr-0.5" />
                Isolated sandbox · {activeScenario.hiddenTestCount} hidden tests
              </span>
              <button
                type="button"
                disabled={runningSim}
                className="folio-btn !py-1 !px-2.5 !text-[9.5px]"
                onClick={async () => {
                  setRunningSim(true);
                  try {
                    const out = await api<{ passed: boolean; feedback: string }>(`/sim/scenarios/${activeScenario.id}/attempt`, 'POST', { code: simCode });
                    await refreshWork();
                    notify(out.feedback);
                  } catch (err) {
                    notify((err as Error).message);
                  } finally {
                    setRunningSim(false);
                  }
                }}
              >
                <Play className="h-2.5 w-2.5" /> {runningSim ? 'Running…' : 'Run Shift'}
              </button>
            </div>
          </div>

          {attempts.slice(0, 2).map(a => (
            <div key={a.id} className={`folio-card !py-1.5 text-[11px] ${a.passed ? '!border-[#4D6E53]' : '!border-[#8C5A3C]'}`}>
              <div className="flex items-center justify-between font-mono text-[9.5px]">
                <span>{a.scenarioId}</span>
                <span className={a.passed ? 'text-[#2F4A34] font-semibold' : 'text-[#8C5A3C]'}>
                  {a.passed ? `PASS · ${a.score}%` : `FAIL · ${a.score}%`}
                </span>
              </div>
              <p className="mt-0.5 font-serif text-[11.5px]">{a.feedback}</p>
            </div>
          ))}
        </div>
      )}

      {/* PODS (3-Stranger Skill Check & Matching — IMPROVE Step 10) */}
      {tab === 'pods' && (
        <div className="space-y-2">
          <div className="folio-card space-y-1.5">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#8C5A3C]">
              3-Stranger Pod Matching
            </div>
            <p className="font-serif text-[12px] leading-snug text-[#231F1D]/80">
              Pass the quick track readiness check to enter the matching pool ({podQueueSize}/3 waiting). Three strangers automatically receive a shared Pod chat & ticket board.
            </p>
            <div className="flex gap-1.5">
              <select className="folio-input !py-1 !text-[11px]" value={podTrack} onChange={e => setPodTrack(e.target.value)}>
                <option value="fullstack">Full-Stack Craft</option>
                <option value="backend">Backend & Safety</option>
                <option value="agents">Small Models & Agents</option>
              </select>
              <button
                type="button"
                className="folio-btn shrink-0 !text-[9.5px]"
                onClick={async () => {
                  try {
                    const r = await api<{ matched: boolean }>('/work/pods/join', 'POST', {
                      track: podTrack,
                      level: 'intermediate',
                      skillScore: 90,
                    });
                    await refreshAll();
                    notify(r.matched ? 'Pod formed with 3 members!' : 'Joined matching queue (waiting for trio)');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                {podQueued ? 'In Queue' : 'Match Me'}
              </button>
            </div>
          </div>

          {pods.map(p => (
            <div key={p.id} className="folio-card flex items-center justify-between !py-1.5">
              <div>
                <div className="font-serif text-[12.5px] font-medium">{p.name}</div>
                <div className="font-mono text-[9px] text-[#231F1D]/60">
                  {p.members.map(m => '@' + m.name).join(' · ')}
                </div>
              </div>
              <button
                type="button"
                className="folio-btn-ghost !py-0.5 !px-2 !text-[9px]"
                onClick={() => {
                  selectGroup(p.groupId);
                  onJumpSpread?.(1);
                }}
              >
                Board →
              </button>
            </div>
          ))}
        </div>
      )}

      {/* DOSSIER (Verified Evidence & Student-Controlled Sharing — IMPROVE Step 9) */}
      {tab === 'dossier' && dossier && (
        <div className="space-y-2">
          <div className="folio-card flex items-center justify-between gap-1.5">
            <div className="truncate font-mono text-[9.5px] text-[#231F1D]/75">
              Share token: <strong className="text-[#8C5A3C]">{dossier.shareToken.slice(0, 10)}…</strong>
            </div>
            <div className="flex gap-1 shrink-0">
              <button
                type="button"
                className="folio-btn-ghost !py-0.5 !px-1.5 !text-[8.5px]"
                onClick={async () => {
                  const pub = await api<{ userName: string; entries: DossierEntry[] }>(`/dossier/public/${dossier.shareToken}`);
                  setRecruiterPreview(pub);
                }}
              >
                <Eye className="h-2.5 w-2.5" /> Recruiter View
              </button>
              <button
                type="button"
                className="folio-btn-ghost !py-0.5 !px-1.5 !text-[8.5px]"
                onClick={async () => {
                  await api('/dossier/share/rotate', 'POST');
                  await refreshWork();
                  setRecruiterPreview(null);
                  notify('Share link rotated');
                }}
              >
                <RefreshCw className="h-2.5 w-2.5" />
              </button>
            </div>
          </div>

          {dossier.entries.length === 0 && (
            <div className="folio-card font-serif italic text-[12px] text-[#231F1D]/65">
              Complete a Work Sim shift, close a Ticket, or finish a Sprint to mint evidence-backed Dossier entries.
            </div>
          )}

          {dossier.entries.slice(0, 4).map(e => (
            <div key={e.id} className="folio-card flex items-start justify-between gap-2 !py-1.5">
              <div>
                <div className="font-serif text-[12.5px] font-medium">
                  {e.title} <span className="font-mono text-[9.5px] text-[#8C5A3C]">({e.score}%)</span>
                </div>
                <div className="text-[11px] text-[#231F1D]/70">{e.summary}</div>
              </div>
              <button
                type="button"
                className={e.shared ? 'folio-btn !py-0.5 !px-1.5 !text-[8.5px] shrink-0' : 'folio-btn-ghost !py-0.5 !px-1.5 !text-[8.5px] shrink-0'}
                onClick={async () => {
                  await api(`/dossier/entries/${e.id}`, 'PATCH', { shared: !e.shared });
                  await refreshWork();
                  if (recruiterPreview) {
                    const pub = await api<{ userName: string; entries: DossierEntry[] }>(`/dossier/public/${dossier.shareToken}`);
                    setRecruiterPreview(pub);
                  }
                }}
              >
                {e.shared ? <Eye className="h-2.5 w-2.5" /> : <EyeOff className="h-2.5 w-2.5" />}
                {e.shared ? 'Shared' : 'Private'}
              </button>
            </div>
          ))}

          {recruiterPreview && (
            <div className="folio-card !border-[#C5A059] !bg-[#262B26] !text-[#FAF6EE] text-[11px]">
              <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#C5A059]">
                Recruiter Public View · @{recruiterPreview.userName}
              </div>
              <p className="mt-1 font-serif">
                Visible items: <strong>{recruiterPreview.entries.length}</strong>{' '}
                {recruiterPreview.entries.length === 0
                  ? '(Nothing shared yet — private by default)'
                  : recruiterPreview.entries.map(x => x.title).join(' · ')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TICKETS */}
      {tab === 'tickets' && (
        <div className="space-y-2">
          {!activeGroup ? (
            <div className="folio-card italic text-[12px]">Select a group on Spread I to manage tickets.</div>
          ) : (
            <>
              <form
                className="flex gap-1.5"
                onSubmit={async e => {
                  e.preventDefault();
                  await api(`/work/group/${activeGroup.id}/tickets`, 'POST', { title: newTicket });
                  setNewTicket('');
                  await refreshGroupModules();
                }}
              >
                <input
                  className="folio-input"
                  placeholder="New ticket title..."
                  value={newTicket}
                  onChange={e => setNewTicket(e.target.value)}
                  required
                />
                <button type="submit" className="folio-btn shrink-0">Add</button>
              </form>
              {tickets.slice(0, 4).map(t => (
                <div key={t.id} className="folio-card flex items-center justify-between gap-2 !py-1.5">
                  <span className="font-serif text-[12.5px] truncate">{t.title}</span>
                  <select
                    className="folio-input !w-auto !py-0.5 !text-[10px] font-mono"
                    value={t.status}
                    onChange={async e => {
                      await api(`/work/tickets/${t.id}`, 'PATCH', { status: e.target.value });
                      await refreshGroupModules();
                      await refreshWork();
                    }}
                  >
                    <option value="todo">To do</option>
                    <option value="doing">Doing</option>
                    <option value="done">Done</option>
                  </select>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* SPRINTS */}
      {tab === 'sprints' && (
        <div className="space-y-2">
          {sprints.slice(0, 3).map(s => {
            const mine = s.ownerId === user.id;
            return (
              <div key={s.id} className="folio-card space-y-1 !py-1.5">
                <div className="flex items-center justify-between">
                  <strong className="font-serif text-[12.5px]">{s.title}</strong>
                  <span className="font-mono text-[9.5px] text-[#8C5A3C]">₹{s.stipend} · {s.status}</span>
                </div>
                <p className="text-[11px] text-[#231F1D]/75">{s.brief}</p>
                {s.status === 'open' && !mine && !s.applied && (
                  <button
                    type="button"
                    className="folio-btn !py-0.5 !px-2 !text-[9px]"
                    onClick={async () => {
                      await api(`/work/sprints/${s.id}/apply`, 'POST');
                      await refreshWork();
                    }}
                  >
                    <Check className="h-2.5 w-2.5" /> Apply
                  </button>
                )}
              </div>
            );
          })}
          <form
            className="folio-card space-y-1"
            onSubmit={async e => {
              e.preventDefault();
              await api('/work/sprints', 'POST', {
                title: sprintForm.title,
                brief: sprintForm.brief,
                stipend: Number(sprintForm.stipend) || 0,
              });
              setSprintForm({ title: '', brief: '', stipend: '1500' });
              await refreshWork();
              notify('Sprint posted');
            }}
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#8C5A3C]">Post Sprint</div>
            <div className="grid grid-cols-3 gap-1">
              <input
                className="folio-input col-span-2 !py-0.5 !text-[11px]"
                placeholder="Title"
                value={sprintForm.title}
                onChange={e => setSprintForm(p => ({ ...p, title: e.target.value }))}
                required
              />
              <input
                className="folio-input !py-0.5 !text-[11px]"
                placeholder="₹"
                value={sprintForm.stipend}
                onChange={e => setSprintForm(p => ({ ...p, stipend: e.target.value }))}
              />
            </div>
            <div className="flex gap-1">
              <input
                className="folio-input !py-0.5 !text-[11px]"
                placeholder="Brief"
                value={sprintForm.brief}
                onChange={e => setSprintForm(p => ({ ...p, brief: e.target.value }))}
                required
              />
              <button type="submit" className="folio-btn shrink-0 !py-0.5 !px-2 !text-[9px]">Post</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const SpreadLeftPage: React.FC<SpreadPageProps> = ({ spreadIndex, onJumpSpread, compact = false }) => {
  const spread = SPREADS[spreadIndex] || SPREADS[0];

  return (
    <div className="flex h-full flex-col justify-between">
      <PageHeader spreadIndex={spreadIndex} compact={compact} />

      <div className="folio-scroll flex-1 overflow-y-auto pr-1">
        {spreadIndex === 0 && <DawnKinshipPage onJumpSpread={onJumpSpread} />}
        {spreadIndex === 1 && <NoonRoomsPage />}
        {spreadIndex === 2 && <GoldenAgentsPage />}
        {spreadIndex === 3 && <DuskCraftPage onJumpSpread={onJumpSpread} />}
      </div>

      <footer className="mt-2 flex items-center justify-between border-t border-[#231F1D]/10 pt-1.5">
        <span className="folio-number">{spread.folioLeft}</span>
        <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#231F1D]/45">
          {spread.readmeModules.join(' · ')}
        </span>
      </footer>
    </div>
  );
};
