import React, { useState } from 'react';
import { Ban, CheckCircle2, Copy, Flag, KeyRound, LogOut, Mail, MessageSquare, RefreshCw, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api } from '../../lib/kinApi';

interface PeopleAccountViewProps {
  onOpenChat: () => void;
}

export const PeopleAccountView: React.FC<PeopleAccountViewProps> = ({ onOpenChat }) => {
  const { user, social, selectGroup, refreshAll, logout, rotateAuthKey, continueWithGoogle, setBackupPassword, notify } = useKin();

  const [friendName, setFriendName] = useState('');
  const [reportUser, setReportUser] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [backupPwInput, setBackupPwInput] = useState('');
  const [googleEmailInput, setGoogleEmailInput] = useState(user?.googleEmail || '');
  const [freshAuthKey, setFreshAuthKey] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);

  if (!user) return null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-bold text-[#17191E]">Friends, Safety &amp; Account Security</h1>
        <p className="text-xs text-[#555D70]">
          Manage trusted connections, block or report abuse, verify your email, and revoke sessions across all devices.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Friends & Requests */}
        <section className="kin-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#374151]">
              <Users className="h-4 w-4 text-[#5267FF]" /> Friends ({social.friends.length})
            </h2>
          </div>

          <form
            className="flex gap-2"
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api('/social/friends/request', 'POST', { username: friendName });
                setFriendName('');
                await refreshAll();
                notify('Friend request sent');
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <input
              className="kin-input"
              placeholder="Add friend by username..."
              value={friendName}
              onChange={e => setFriendName(e.target.value)}
              required
            />
            <button type="submit" className="kin-btn-primary shrink-0">
              <UserPlus className="h-4 w-4" /> Send
            </button>
          </form>

          {social.incoming.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono text-[11px] font-semibold uppercase text-[#5267FF]">Incoming Requests</div>
              {social.incoming.map(u => (
                <div key={u.id} className="flex items-center justify-between rounded-lg border border-[#5267FF]/25 bg-[#5267FF]/5 p-2.5 text-sm">
                  <span className="font-medium">@{u.name}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="kin-btn-primary !py-1 text-xs"
                      onClick={async () => {
                        await api('/social/friends/respond', 'POST', { userId: u.id, accept: true });
                        await refreshAll();
                        notify(`Connected with @${u.name}`);
                      }}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="kin-btn-ghost !py-1 text-xs"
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
            </div>
          )}

          <div className="space-y-2">
            {social.friends.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No friends connected yet.</p>
            ) : (
              social.friends.map(u => (
                <div key={u.id} className="flex items-center justify-between rounded-lg border border-[#E4E7EE] bg-[#FAFBFD] p-2.5 text-sm">
                  <span className="font-medium">@{u.name}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="kin-btn-ghost !py-1 text-xs"
                      onClick={async () => {
                        const g = await api<{ id: string }>('/chat/dm', 'POST', { username: u.name });
                        await refreshAll();
                        selectGroup(g.id);
                        onOpenChat();
                      }}
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> DM
                    </button>
                    <button
                      type="button"
                      className="kin-btn-ghost !py-1 text-xs !text-rose-600"
                      onClick={async () => {
                        await api('/social/block', 'POST', { userId: u.id });
                        await refreshAll();
                        notify(`Blocked @${u.name}`);
                      }}
                    >
                      <Ban className="h-3.5 w-3.5" /> Block
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {social.outgoing.length > 0 && (
            <div className="text-xs text-[#6B7280]">
              Outgoing requests: {social.outgoing.map(u => '@' + u.name).join(', ')}
            </div>
          )}
        </section>

        {/* Safety, Email Verification & Revocable Sessions */}
        <section className="space-y-4">
          <div className="kin-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#374151]">
                <Mail className="h-4 w-4 text-[#5267FF]" /> Email Check &amp; Sessions
              </h2>
              {user.emailVerified && (
                <span className="kin-badge bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                className="kin-input"
                type="email"
                placeholder="you@domain.edu"
                value={emailInput}
                onChange={e => setEmailInput(e.target.value)}
              />
              <button
                type="button"
                className="kin-btn shrink-0 text-xs"
                onClick={async () => {
                  try {
                    const r = await api<{ devCode?: string }>('/auth/email/request', 'POST', { email: emailInput });
                    setDevCode(r.devCode || null);
                    notify(r.devCode ? `Dev verification code: ${r.devCode}` : 'Verification code sent');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Send Code
              </button>
            </div>
            {devCode && (
              <div className="rounded-md bg-[#5267FF]/10 px-3 py-1.5 font-mono text-xs text-[#5267FF]">
                Dev code: <strong>{devCode}</strong>
              </div>
            )}
            <div className="flex gap-2">
              <input
                className="kin-input font-mono"
                placeholder="Verification code"
                value={verifyCode}
                onChange={e => setVerifyCode(e.target.value)}
              />
              <button
                type="button"
                className="kin-btn-ghost shrink-0 text-xs"
                onClick={async () => {
                  try {
                    await api('/auth/email/verify', 'POST', { code: verifyCode });
                    setVerifyCode('');
                    notify('Email verified!');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Confirm
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[#E4E7EE] pt-3">
              <button type="button" className="kin-btn-ghost flex-1 text-xs" onClick={() => logout(false)}>
                <LogOut className="h-3.5 w-3.5" /> Lock / Sign Out
              </button>
              <button
                type="button"
                className="kin-btn flex-1 !bg-rose-600 !border-rose-600 text-xs"
                onClick={() => logout(true)}
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Logout Everywhere
              </button>
            </div>
          </div>

          {/* Auth Key, Google Linking & Backup Password */}
          <div className="kin-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#374151]">
                <KeyRound className="h-4 w-4 text-[#5267FF]" /> Auth Key &amp; Recovery Vault
              </h2>
              <span className="font-mono text-[11px] text-[#6B7280]">{user.authKeyHint || 'kin_key_••••'}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F7F6F2] p-3 text-xs">
              <div>
                <div className="font-semibold text-[#17191E]">Unique Username: @{user.name}</div>
                <div className="text-[#555D70]">
                  Google Account: {user.googleEmail ? <strong>{user.googleEmail}</strong> : 'Not linked'}
                </div>
              </div>
              <button
                type="button"
                className="kin-btn-ghost !py-1 text-xs"
                onClick={async () => {
                  const key = await rotateAuthKey();
                  setFreshAuthKey(key);
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Rotate Auth Key
              </button>
            </div>

            {freshAuthKey && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 space-y-1.5 text-xs">
                <div className="font-semibold text-emerald-900">New Auth Key (shown once — copy now):</div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 break-all rounded bg-white p-1.5 font-mono text-[11px]">{freshAuthKey}</code>
                  <button
                    type="button"
                    className="kin-btn !py-1 text-xs shrink-0"
                    onClick={() => {
                      navigator.clipboard.writeText(freshAuthKey).catch(() => {});
                      notify('Copied new Auth Key');
                    }}
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
              </div>
            )}

            <form
              className="flex gap-2"
              onSubmit={async e => {
                e.preventDefault();
                try {
                  await continueWithGoogle(googleEmailInput);
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input
                className="kin-input text-xs"
                type="email"
                placeholder="Link Google email (name@gmail.com)"
                value={googleEmailInput}
                onChange={e => setGoogleEmailInput(e.target.value)}
                required
              />
              <button type="submit" className="kin-btn-ghost shrink-0 text-xs">
                Link Google
              </button>
            </form>

            <form
              className="flex gap-2"
              onSubmit={async e => {
                e.preventDefault();
                try {
                  await setBackupPassword(emailInput, backupPwInput);
                  setBackupPwInput('');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input
                className="kin-input text-xs"
                type="password"
                placeholder="Set / update Backup Password (8+ chars)"
                value={backupPwInput}
                onChange={e => setBackupPwInput(e.target.value)}
                required
              />
              <button type="submit" className="kin-btn shrink-0 text-xs">
                Save Backup PW
              </button>
            </form>
          </div>

          <div className="kin-card p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#374151]">
              <Flag className="h-4 w-4 text-rose-600" /> Block &amp; Report
            </h2>
            <input
              className="kin-input"
              placeholder="Username"
              value={reportUser}
              onChange={e => setReportUser(e.target.value)}
            />
            <input
              className="kin-input"
              placeholder="Reason for report"
              value={reportReason}
              onChange={e => setReportReason(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className="kin-btn-ghost flex-1 text-xs"
                onClick={async () => {
                  try {
                    await api('/social/block', 'POST', { username: reportUser });
                    setReportUser('');
                    await refreshAll();
                    notify('User blocked');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Block User
              </button>
              <button
                type="button"
                className="kin-btn flex-1 text-xs"
                onClick={async () => {
                  try {
                    await api('/social/report', 'POST', { username: reportUser, reason: reportReason || 'Abuse report' });
                    setReportReason('');
                    notify('Report recorded');
                  } catch (err) {
                    notify((err as Error).message);
                  }
                }}
              >
                Submit Report
              </button>
            </div>

            {social.blocked.length > 0 && (
              <div className="space-y-1.5 border-t border-[#E4E7EE] pt-2.5">
                <div className="font-mono text-[11px] uppercase text-[#6B7280]">Blocked Users</div>
                {social.blocked.map(b => (
                  <div key={b.id} className="flex items-center justify-between text-xs">
                    <span>@{b.name}</span>
                    <button
                      type="button"
                      className="text-[#5267FF] hover:underline"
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
        </section>
      </div>
    </div>
  );
};
