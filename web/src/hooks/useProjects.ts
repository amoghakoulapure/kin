import { useCallback, useEffect, useState } from 'react';
import { api, ClientPortalData, ProjectInvite, ProjectNotebook } from '../lib/kinApi';

export function useProjects(signedIn: boolean) {
  const [projects, setProjects] = useState<ProjectNotebook[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const refreshProjects = useCallback(async () => {
    if (!signedIn) {
      setProjects([]);
      setActiveProjectId(null);
      return;
    }
    setLoadingProjects(true);
    try {
      const out = await api<{ projects: ProjectNotebook[] }>('/projects/');
      setProjects(out.projects);
      setActiveProjectId(prev => (prev && out.projects.some(p => p.id === prev) ? prev : out.projects[0]?.id || null));
    } catch {
      // ignore
    } finally {
      setLoadingProjects(false);
    }
  }, [signedIn]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const activeProject = projects.find(p => p.id === activeProjectId) || null;

  const createProject = useCallback(async (payload: { title: string; description?: string; coverColor?: string; tag?: string; clientPasscode?: string }) => {
    const p = await api<ProjectNotebook>('/projects/', 'POST', payload);
    setProjects(prev => [p, ...prev]);
    setActiveProjectId(p.id);
    return p;
  }, []);

  const updateProject = useCallback(async (pid: string, patch: Record<string, unknown>) => {
    const p = await api<ProjectNotebook>(`/projects/${pid}`, 'PATCH', patch);
    setProjects(prev => prev.map(x => (x.id === p.id ? p : x)));
    return p;
  }, []);

  const addTask = useCallback(async (pid: string, payload: Record<string, unknown>) => {
    const { project } = await api<{ project: ProjectNotebook }>(`/projects/${pid}/tasks`, 'POST', payload);
    setProjects(prev => prev.map(x => (x.id === project.id ? project : x)));
    return project;
  }, []);

  const updateTask = useCallback(async (pid: string, tid: string, patch: Record<string, unknown>) => {
    const { project } = await api<{ project: ProjectNotebook }>(`/projects/${pid}/tasks/${tid}`, 'PATCH', patch);
    setProjects(prev => prev.map(x => (x.id === project.id ? project : x)));
    return project;
  }, []);

  const addUpdate = useCallback(async (pid: string, text: string, internalOnly = false) => {
    const p = await api<ProjectNotebook>(`/projects/${pid}/updates`, 'POST', { text, internalOnly });
    setProjects(prev => prev.map(x => (x.id === p.id ? p : x)));
    return p;
  }, []);

  const updateMemberRole = useCallback(async (pid: string, uid: string, role: string) => {
    const p = await api<ProjectNotebook>(`/projects/${pid}/members/${uid}`, 'PATCH', { role });
    setProjects(prev => prev.map(x => (x.id === p.id ? p : x)));
    return p;
  }, []);

  const updateClientRequest = useCallback(async (pid: string, rid: string, patch: { status?: string; teamReply?: string }) => {
    const { project } = await api<{ project: ProjectNotebook }>(`/projects/${pid}/requests/${rid}`, 'PATCH', patch);
    setProjects(prev => prev.map(x => (x.id === project.id ? project : x)));
    return project;
  }, []);

  return {
    projects,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    loadingProjects,
    refreshProjects,
    createProject,
    updateProject,
    addTask,
    updateTask,
    addUpdate,
    updateMemberRole,
    updateClientRequest,
  };
}

export function useInvites(signedIn: boolean) {
  const [incoming, setIncoming] = useState<ProjectInvite[]>([]);
  const [outgoing, setOutgoing] = useState<ProjectInvite[]>([]);

  const refreshInvites = useCallback(async () => {
    if (!signedIn) {
      setIncoming([]);
      setOutgoing([]);
      return;
    }
    try {
      const out = await api<{ incoming: ProjectInvite[]; outgoing: ProjectInvite[] }>('/projects/invites/inbox');
      setIncoming(out.incoming);
      setOutgoing(out.outgoing);
    } catch {
      // ignore
    }
  }, [signedIn]);

  useEffect(() => {
    refreshInvites();
  }, [refreshInvites]);

  const sendInvite = useCallback(async (projectId: string, username: string, role: string) => {
    const inv = await api<ProjectInvite>(`/projects/${projectId}/invites`, 'POST', { username, role });
    await refreshInvites();
    return inv;
  }, [refreshInvites]);

  const respondInvite = useCallback(async (inviteId: string, accept: boolean) => {
    const out = await api<{ ok: boolean }>(`/projects/invites/${inviteId}/respond`, 'POST', { accept });
    await refreshInvites();
    return out;
  }, [refreshInvites]);

  return { incoming, outgoing, refreshInvites, sendInvite, respondInvite };
}

export function useClientPortal() {
  const [portal, setPortal] = useState<ClientPortalData | null>(null);
  const [passcodeUsed, setPasscodeUsed] = useState('');
  const [clientDisplayName, setClientDisplayName] = useState('Client Stakeholder');

  const openPortal = useCallback(async (accessId: string, passcode = '', displayName = '') => {
    const cleanId = accessId.trim().toUpperCase();
    const qs = passcode.trim() ? `?passcode=${encodeURIComponent(passcode.trim())}` : '';
    const data = await api<ClientPortalData>(`/projects/client/${encodeURIComponent(cleanId)}${qs}`);
    setPortal(data);
    setPasscodeUsed(passcode.trim());
    if (displayName.trim()) setClientDisplayName(displayName.trim());
    return data;
  }, []);

  const submitFeatureRequest = useCallback(
    async (payload: { title: string; description: string; kind: string; priority: string; attachmentNote?: string }) => {
      if (!portal) throw new Error('No active client portal');
      const res = await api<{ portal: ClientPortalData }>(
        `/projects/client/${encodeURIComponent(portal.clientAccessId)}/requests`,
        'POST',
        { ...payload, passcode: passcodeUsed, clientName: clientDisplayName }
      );
      setPortal(res.portal);
      return res.portal;
    },
    [portal, passcodeUsed, clientDisplayName]
  );

  const exitPortal = useCallback(() => {
    setPortal(null);
    setPasscodeUsed('');
  }, []);

  return { portal, clientDisplayName, setClientDisplayName, openPortal, submitFeatureRequest, exitPortal };
}
