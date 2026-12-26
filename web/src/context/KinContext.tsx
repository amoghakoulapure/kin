import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  api,
  DossierProfile,
  KinAgent,
  KinGroup,
  KinMessage,
  KinPlugin,
  KinPod,
  KinSprint,
  KinTicket,
  KinUser,
  SimAttempt,
  SimScenario,
  SocialState,
} from '../lib/kinApi';
import { getSupabase, initSupabase } from '../lib/supabaseClient';

interface CallPeerVideo {
  id: string;
  stream: MediaStream;
  muted: boolean;
}

interface KinContextValue {
  user: KinUser | null;
  loadingAuth: boolean;
  supabaseReady: boolean;
  offlinePreview: boolean;
  toast: string | null;
  notify: (msg: string) => void;
  // Data
  social: SocialState;
  groups: KinGroup[];
  activeGroupId: string | null;
  activeChannelId: string | null;
  activeGroup: KinGroup | null;
  messages: KinMessage[];
  agents: KinAgent[];
  modelAvailable: boolean;
  plugins: KinPlugin[];
  pluginCatalog: Record<string, { name: string; command: string; url: string; help: string }>;
  tickets: KinTicket[];
  sprints: KinSprint[];
  scenarios: SimScenario[];
  attempts: SimAttempt[];
  pods: KinPod[];
  podQueued: { id: string; track: string; level: string } | null;
  podQueueSize: number;
  dossier: DossierProfile | null;
  // Call state
  callChannelId: string | null;
  callVideos: CallPeerVideo[];
  turnEnabled: boolean;
  // Actions
  selectGroup: (gid: string) => void;
  selectChannel: (cid: string) => void;
  login: (username: string, password: string) => Promise<void>;
  loginWithKey: (username: string, authKey: string) => Promise<void>;
  register: (username: string, password: string, email?: string) => Promise<{ authKey?: string }>;
  registerWithKey: (username: string, opts?: { backupPassword?: string; email?: string }) => Promise<{ authKey: string }>;
  signInWithSupabase: (email: string, password: string) => Promise<void>;
  signUpWithSupabase: (email: string, password: string, username?: string) => Promise<{ needsConfirmation: boolean }>;
  signInWithSupabaseMagicLink: (email: string) => Promise<void>;
  signInWithSupabaseGoogle: () => Promise<void>;
  continueWithGoogle: (email: string, username?: string) => Promise<{ authKey?: string | null }>;
  rotateAuthKey: () => Promise<string>;
  recoverAuthKey: (username: string, email: string, backupPassword: string) => Promise<string>;
  setBackupPassword: (email: string, password?: string) => Promise<void>;
  logout: (everywhere?: boolean) => Promise<void>;
  refreshMe: () => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshMessages: (cid?: string) => Promise<void>;
  refreshGroupModules: (gid?: string) => Promise<void>;
  refreshWork: () => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  joinCall: (video: boolean) => Promise<void>;
  shareScreen: () => Promise<void>;
  hangupCall: () => Promise<void>;
}

const KinContext = createContext<KinContextValue | null>(null);

const EMPTY_SOCIAL: SocialState = { friends: [], incoming: [], outgoing: [], blocked: [] };

export const KinProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<KinUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [supabaseReady, setSupabaseReady] = useState(false);
  const [offlinePreview, setOfflinePreview] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [social, setSocial] = useState<SocialState>(EMPTY_SOCIAL);
  const [groups, setGroups] = useState<KinGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [messages, setMessages] = useState<KinMessage[]>([]);
  const [agents, setAgents] = useState<KinAgent[]>([]);
  const [modelAvailable, setModelAvailable] = useState(false);
  const [plugins, setPlugins] = useState<KinPlugin[]>([]);
  const [pluginCatalog, setPluginCatalog] = useState<Record<string, { name: string; command: string; url: string; help: string }>>({});
  const [tickets, setTickets] = useState<KinTicket[]>([]);
  const [sprints, setSprints] = useState<KinSprint[]>([]);
  const [scenarios, setScenarios] = useState<SimScenario[]>([]);
  const [attempts, setAttempts] = useState<SimAttempt[]>([]);
  const [pods, setPods] = useState<KinPod[]>([]);
  const [podQueued, setPodQueued] = useState<{ id: string; track: string; level: string } | null>(null);
  const [podQueueSize, setPodQueueSize] = useState(0);
  const [dossier, setDossier] = useState<DossierProfile | null>(null);
  const [turnEnabled, setTurnEnabled] = useState(false);

  // WebRTC call refs
  const [callChannelId, setCallChannelId] = useState<string | null>(null);
  const [callVideos, setCallVideos] = useState<CallPeerVideo[]>([]);
  const callRef = useRef<{
    cid: string | null;
    stream: MediaStream | null;
    iceServers: RTCIceServer[];
    peers: Map<string, { pc: RTCPeerConnection; queue: RTCIceCandidateInit[] }>;
  }>({ cid: null, stream: null, iceServers: [{ urls: 'stun:stun.l.google.com:19302' }], peers: new Map() });

  const activeChannelRef = useRef<string | null>(null);
  const activeGroupRef = useRef<string | null>(null);
  activeChannelRef.current = activeChannelId;
  activeGroupRef.current = activeGroupId;

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const activeGroup = groups.find(g => g.id === activeGroupId) || null;

  const refreshMessages = useCallback(async (cid?: string) => {
    const targetCid = cid || activeChannelRef.current;
    if (!targetCid) {
      setMessages([]);
      return;
    }
    try {
      const out = await api<{ messages: KinMessage[] }>(`/chat/channels/${targetCid}/messages`);
      if (targetCid === (cid || activeChannelRef.current)) {
        setMessages(out.messages);
      }
    } catch {
      // ignore stale channel
    }
  }, []);

  const refreshGroupModules = useCallback(async (gid?: string) => {
    const targetGid = gid || activeGroupRef.current;
    if (!targetGid) {
      setAgents([]);
      setPlugins([]);
      setTickets([]);
      return;
    }
    const [aRes, pRes, tRes] = await Promise.allSettled([
      api<{ agents: KinAgent[]; modelAvailable: boolean }>(`/agents/group/${targetGid}`),
      api<{ installed: KinPlugin[]; catalog: Record<string, { name: string; command: string; url: string; help: string }> }>(`/plugins/group/${targetGid}`),
      api<{ tickets: KinTicket[] }>(`/work/group/${targetGid}/tickets`),
    ]);
    if (aRes.status === 'fulfilled') {
      setAgents(aRes.value.agents);
      setModelAvailable(aRes.value.modelAvailable);
    }
    if (pRes.status === 'fulfilled') {
      setPlugins(pRes.value.installed);
      setPluginCatalog(pRes.value.catalog);
    }
    if (tRes.status === 'fulfilled') {
      setTickets(tRes.value.tickets);
    }
  }, []);

  const refreshWork = useCallback(async () => {
    const [spRes, scRes, atRes, pdRes, doRes, iceRes] = await Promise.allSettled([
      api<{ sprints: KinSprint[] }>('/work/sprints'),
      api<{ scenarios: SimScenario[] }>('/sim/scenarios'),
      api<{ attempts: SimAttempt[] }>('/sim/attempts'),
      api<{ pods: KinPod[]; queued: { id: string; track: string; level: string } | null; queueSize: number }>('/work/pods'),
      api<DossierProfile>('/dossier/me'),
      api<{ iceServers: RTCIceServer[]; turnEnabled: boolean }>('/calls/ice'),
    ]);
    if (spRes.status === 'fulfilled') setSprints(spRes.value.sprints);
    if (scRes.status === 'fulfilled') setScenarios(scRes.value.scenarios);
    if (atRes.status === 'fulfilled') setAttempts(atRes.value.attempts);
    if (pdRes.status === 'fulfilled') {
      setPods(pdRes.value.pods);
      setPodQueued(pdRes.value.queued);
      setPodQueueSize(pdRes.value.queueSize);
    }
    if (doRes.status === 'fulfilled') setDossier(doRes.value);
    if (iceRes.status === 'fulfilled') setTurnEnabled(iceRes.value.turnEnabled);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [soc, grp] = await Promise.all([
        api<SocialState>('/social/friends'),
        api<{ groups: KinGroup[] }>('/chat/groups'),
      ]);
      setSocial(soc);
      setGroups(grp.groups);
      let nextGid = activeGroupRef.current;
      if (!grp.groups.some(g => g.id === nextGid)) {
        nextGid = grp.groups[0]?.id || null;
        setActiveGroupId(nextGid);
      }
      const gObj = grp.groups.find(g => g.id === nextGid);
      let nextCid = activeChannelRef.current;
      if (!gObj || !gObj.channels.some(c => c.id === nextCid)) {
        nextCid = gObj?.channels[0]?.id || null;
        setActiveChannelId(nextCid);
      }
      await Promise.all([
        nextCid ? refreshMessages(nextCid) : Promise.resolve(setMessages([])),
        nextGid ? refreshGroupModules(nextGid) : Promise.resolve(),
        refreshWork(),
      ]);
    } catch (e) {
      notify((e as Error).message);
    }
  }, [notify, refreshGroupModules, refreshMessages, refreshWork]);

  const exchangeSupabaseSession = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) return null;
    // Verify JWT via getClaims() (per Supabase docs: never trust unverified getSession() alone)
    const { data: claimsData } = await sb.auth.getClaims();
    if (!claimsData?.claims?.sub) return null;
    const { data: sessData } = await sb.auth.getSession();
    const accessToken = sessData.session?.access_token;
    if (!accessToken) return null;
    const out = await api<{ user: KinUser; authKey?: string | null }>('/auth/supabase/exchange', 'POST', { accessToken });
    setUser(out.user);
    setOfflinePreview(false);
    return out.user;
  }, []);

  // Initial session probe: initialize Supabase client from public config, verify Supabase claims OR server session cookie
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    (async () => {
      try {
        const pub = await api<{ supabase?: { url?: string | null; publishableKey?: string | null } }>('/billing/public/config').catch(() => null);
        const sb = initSupabase(pub?.supabase?.url, pub?.supabase?.publishableKey);
        if (active) setSupabaseReady(!!sb);

        if (sb) {
          const { data: sub } = sb.auth.onAuthStateChange(async event => {
            if (!active) return;
            if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
              await exchangeSupabaseSession().catch(() => {});
            } else if (event === 'SIGNED_OUT') {
              setUser(null);
            }
          });
          unsubscribe = () => sub.subscription.unsubscribe();
        }

        // First try existing verified server cookie session
        try {
          const me = await api<KinUser>('/auth/me');
          if (!active) return;
          setUser(me);
          setOfflinePreview(false);
          return;
        } catch {
          // If no server cookie yet, verify Supabase Auth claims and exchange into HttpOnly session
          if (sb) {
            const exchanged = await exchangeSupabaseSession().catch(() => null);
            if (exchanged && active) return;
          }
        }
        if (active) setUser(null);
      } catch (err) {
        if (!active) return;
        const msg = (err as Error).message || '';
        if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
          setOfflinePreview(true);
        }
        setUser(null);
      } finally {
        if (active) setLoadingAuth(false);
      }
    })();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [exchangeSupabaseSession]);

  // WebRTC helpers
  const upsertVideo = useCallback((id: string, stream: MediaStream, muted: boolean) => {
    setCallVideos(prev => {
      const idx = prev.findIndex(v => v.id === id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { id, stream, muted };
        return copy;
      }
      return [...prev, { id, stream, muted }];
    });
  }, []);

  const closePeer = useCallback((id: string) => {
    const p = callRef.current.peers.get(id);
    if (p) {
      p.pc.close();
      callRef.current.peers.delete(id);
    }
    setCallVideos(prev => prev.filter(v => v.id !== id));
  }, []);

  const sendSignal = useCallback(async (to: string, data: unknown) => {
    if (!callRef.current.cid) return;
    await api(`/calls/${callRef.current.cid}/signal`, 'POST', { to, data });
  }, []);

  const getOrCreatePeer = useCallback(
    (peerId: string) => {
      const existing = callRef.current.peers.get(peerId);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: callRef.current.iceServers });
      const entry = { pc, queue: [] as RTCIceCandidateInit[] };
      callRef.current.stream?.getTracks().forEach(t => pc.addTrack(t, callRef.current.stream!));
      pc.onicecandidate = e => {
        if (e.candidate) sendSignal(peerId, { candidate: e.candidate }).catch(() => {});
      };
      pc.ontrack = e => {
        if (e.streams[0]) upsertVideo(peerId, e.streams[0], false);
      };
      callRef.current.peers.set(peerId, entry);
      return entry;
    },
    [sendSignal, upsertVideo]
  );

  const handleSignal = useCallback(
    async (from: string, data: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) => {
      const entry = getOrCreatePeer(from);
      const { pc } = entry;
      if (data.description) {
        await pc.setRemoteDescription(data.description);
        for (const c of entry.queue.splice(0)) await pc.addIceCandidate(c);
        if (data.description.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          await sendSignal(from, { description: pc.localDescription });
        }
      } else if (data.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate);
        else entry.queue.push(data.candidate);
      }
    },
    [getOrCreatePeer, sendSignal]
  );

  const hangupCall = useCallback(async () => {
    const was = callRef.current.cid;
    [...callRef.current.peers.keys()].forEach(closePeer);
    callRef.current.stream?.getTracks().forEach(t => t.stop());
    callRef.current.stream = null;
    callRef.current.cid = null;
    setCallChannelId(null);
    setCallVideos([]);
    if (was) {
      await api(`/calls/${was}/leave`, 'POST').catch(() => {});
    }
  }, [closePeer]);

  const joinCall = useCallback(
    async (video: boolean) => {
      if (!activeChannelRef.current || !user) return;
      if (!navigator.mediaDevices) throw new Error('Calls require HTTPS or localhost');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
      callRef.current.stream = stream;
      try {
        const cid = activeChannelRef.current;
        callRef.current.cid = cid;
        setCallChannelId(cid);
        const res = await api<{ peers: { id: string; name: string }[]; iceServers?: RTCIceServer[] }>(`/calls/${cid}/join`, 'POST');
        if (res.iceServers?.length) callRef.current.iceServers = res.iceServers;
        upsertVideo(user.id, stream, true);
        for (const peerInfo of res.peers) {
          const { pc } = getOrCreatePeer(peerInfo.id);
          await pc.setLocalDescription(await pc.createOffer());
          await sendSignal(peerInfo.id, { description: pc.localDescription });
        }
      } catch (err) {
        await hangupCall();
        throw err;
      }
    },
    [getOrCreatePeer, hangupCall, sendSignal, upsertVideo, user]
  );

  const shareScreen = useCallback(async () => {
    if (!callRef.current.stream?.getVideoTracks().length) {
      throw new Error('Start a video call first to share your screen');
    }
    const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const track = screenStream.getVideoTracks()[0];
    const swap = (t: MediaStreamTrack) => {
      callRef.current.peers.forEach(p => {
        p.pc.getSenders().find(s => s.track?.kind === 'video')?.replaceTrack(t);
      });
    };
    swap(track);
    track.onended = () => {
      const cam = callRef.current.stream?.getVideoTracks()[0];
      if (cam) swap(cam);
    };
  }, []);

  // SSE event stream when signed in — keeps chat, projects, invites, social, work, agents & billing live on-time
  useEffect(() => {
    if (!user) return;
    refreshAll();
    const es = new EventSource('/api/chat/events');
    let chain = Promise.resolve();
    es.onmessage = ev => {
      chain = chain
        .then(async () => {
          const e = JSON.parse(ev.data);
          window.dispatchEvent(new CustomEvent('kin:sse', { detail: e }));
          if (e.type === 'message' && e.channelId === activeChannelRef.current) {
            setMessages(prev => (prev.some(m => m.id === e.message.id) ? prev : [...prev, e.message]));
            if (e.message.bot) await refreshGroupModules();
          }
          if (e.type === 'groups') await refreshAll();
          if (e.type === 'social-updated') {
            const soc = await api<SocialState>('/social/friends').catch(() => null);
            if (soc) setSocial(soc);
          }
          if (e.type === 'work-updated') {
            await Promise.all([refreshGroupModules(), refreshWork()]);
          }
          if (e.type === 'invites-updated' && e.projectTitle && e.fromUserName) {
            notify(`New invite from @${e.fromUserName} to ${e.projectTitle} (${e.role})`);
          }
          if (e.type === 'project-updated' && e.reason === 'client-request' && e.title) {
            notify(`New client request from ${e.submittedBy || 'Client'}: "${e.title}"`);
          }
          if (e.type === 'call-signal' && e.channelId === callRef.current.cid) {
            await handleSignal(e.from, e.data);
          }
          if (e.type === 'call-left' && e.channelId === callRef.current.cid) {
            closePeer(e.from);
          }
        })
        .catch(() => {});
    };
    return () => {
      es.close();
    };
  }, [user, refreshAll, refreshGroupModules, refreshWork, handleSignal, closePeer, notify]);

  const selectGroup = useCallback(
    (gid: string) => {
      setActiveGroupId(gid);
      const g = groups.find(x => x.id === gid);
      const nextCid = g?.channels[0]?.id || null;
      setActiveChannelId(nextCid);
      if (nextCid) refreshMessages(nextCid);
      refreshGroupModules(gid);
    },
    [groups, refreshGroupModules, refreshMessages]
  );

  const selectChannel = useCallback(
    (cid: string) => {
      setActiveChannelId(cid);
      refreshMessages(cid);
    },
    [refreshMessages]
  );

  const login = useCallback(async (username: string, password: string) => {
    const out = await api<{ user: KinUser }>('/auth/login', 'POST', { username, password });
    setUser(out.user);
    setOfflinePreview(false);
    notify(`Welcome back, @${out.user.name}`);
  }, [notify]);

  const loginWithKey = useCallback(async (username: string, authKey: string) => {
    const out = await api<{ user: KinUser }>('/auth/login', 'POST', { username, authKey });
    setUser(out.user);
    setOfflinePreview(false);
    notify(`Notebook unlocked for @${out.user.name}`);
  }, [notify]);

  const register = useCallback(async (username: string, password: string, email?: string) => {
    const out = await api<{ user: KinUser; authKey?: string }>('/auth/register', 'POST', { username, password, email: email || undefined });
    setUser(out.user);
    setOfflinePreview(false);
    notify(`Account created for @${out.user.name}`);
    return { authKey: out.authKey };
  }, [notify]);

  const registerWithKey = useCallback(async (username: string, opts?: { backupPassword?: string; email?: string }) => {
    const bp = opts?.backupPassword?.trim() || undefined;
    const out = await api<{ user: KinUser; authKey?: string }>('/auth/register', 'POST', {
      username: username.trim().toLowerCase(),
      authKeyOnly: true,
      password: bp,
      backupPassword: bp,
      email: opts?.email?.trim() || undefined,
    });
    setUser(out.user);
    setOfflinePreview(false);
    notify(`Claimed @${out.user.name} — save your Auth Key!`);
    return { authKey: out.authKey || out.user.authKeyHint || '' };
  }, [notify]);

  const signInWithSupabase = useCallback(async (email: string, password: string) => {
    const sb = getSupabase();
    if (!sb) throw new Error('Supabase Auth is not configured');
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
    const u = await exchangeSupabaseSession();
    if (u) notify(`Signed in via Supabase Auth as @${u.name}`);
  }, [exchangeSupabaseSession, notify]);

  const signUpWithSupabase = useCallback(async (email: string, password: string, username?: string) => {
    const sb = getSupabase();
    if (!sb) throw new Error('Supabase Auth is not configured');
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: username ? { username: username.trim().toLowerCase(), full_name: username.trim() } : undefined,
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw new Error(error.message);
    if (data.session) {
      await exchangeSupabaseSession();
      notify('Supabase account created & signed in!');
      return { needsConfirmation: false };
    }
    notify('Check your email to confirm your Supabase account!');
    return { needsConfirmation: true };
  }, [exchangeSupabaseSession, notify]);

  const signInWithSupabaseMagicLink = useCallback(async (email: string) => {
    const sb = getSupabase();
    if (!sb) throw new Error('Supabase Auth is not configured');
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) throw new Error(error.message);
    notify('Magic link sent! Check your email inbox.');
  }, [notify]);

  const signInWithSupabaseGoogle = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) throw new Error('Supabase Auth is not configured');
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw new Error(error.message);
  }, []);

  const continueWithGoogle = useCallback(async (email: string, username?: string) => {
    const out = await api<{ user: KinUser; authKey?: string | null }>('/auth/google', 'POST', { email, username: username || undefined });
    setUser(out.user);
    setOfflinePreview(false);
    notify(`Connected Google account (${email})`);
    return { authKey: out.authKey };
  }, [notify]);

  const rotateAuthKey = useCallback(async () => {
    const out = await api<{ authKey: string; user: KinUser }>('/auth/key/rotate', 'POST');
    setUser(out.user);
    notify('New Auth Key generated — copy and store it safely');
    return out.authKey;
  }, [notify]);

  const recoverAuthKey = useCallback(async (username: string, email: string, backupPassword: string) => {
    const out = await api<{ authKey: string; user: KinUser }>('/auth/recover-key', 'POST', { username, email, backupPassword });
    setUser(out.user);
    setOfflinePreview(false);
    notify('Auth Key rotated & old sessions revoked');
    return out.authKey;
  }, [notify]);

  const setBackupPassword = useCallback(async (email: string, password?: string) => {
    const out = await api<{ user: KinUser }>('/auth/backup-password', 'POST', { email: email || undefined, password: password || undefined });
    setUser(out.user);
    notify('Recovery settings updated');
  }, [notify]);

  const refreshMe = useCallback(async () => {
    try {
      const me = await api<KinUser>('/auth/me');
      setUser(me);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(async (everywhere = false) => {
    await hangupCall();
    const sb = getSupabase();
    if (sb) {
      await sb.auth.signOut({ scope: everywhere ? 'global' : 'local' }).catch(() => {});
    }
    await api(everywhere ? '/auth/logout-all' : '/auth/logout', 'POST').catch(() => {});
    setUser(null);
    setSocial(EMPTY_SOCIAL);
    setGroups([]);
    setMessages([]);
    setActiveGroupId(null);
    setActiveChannelId(null);
    notify(everywhere ? 'All sessions revoked everywhere' : 'Signed out');
  }, [hangupCall, notify]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!activeChannelRef.current) return;
      await api(`/chat/channels/${activeChannelRef.current}/messages`, 'POST', { text });
    },
    []
  );

  return (
    <KinContext.Provider
      value={{
        user,
        loadingAuth,
        supabaseReady,
        offlinePreview,
        toast,
        notify,
        social,
        groups,
        activeGroupId,
        activeChannelId,
        activeGroup,
        messages,
        agents,
        modelAvailable,
        plugins,
        pluginCatalog,
        tickets,
        sprints,
        scenarios,
        attempts,
        pods,
        podQueued,
        podQueueSize,
        dossier,
        callChannelId,
        callVideos,
        turnEnabled,
        selectGroup,
        selectChannel,
        login,
        loginWithKey,
        register,
        registerWithKey,
        signInWithSupabase,
        signUpWithSupabase,
        signInWithSupabaseMagicLink,
        signInWithSupabaseGoogle,
        continueWithGoogle,
        rotateAuthKey,
        recoverAuthKey,
        setBackupPassword,
        logout,
        refreshMe,
        refreshAll,
        refreshMessages,
        refreshGroupModules,
        refreshWork,
        sendMessage,
        joinCall,
        shareScreen,
        hangupCall,
      }}
    >
      {children}
    </KinContext.Provider>
  );
};

export function useKin(): KinContextValue {
  const ctx = useContext(KinContext);
  if (!ctx) throw new Error('useKin must be used within KinProvider');
  return ctx;
}
