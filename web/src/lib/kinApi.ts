export interface KinUser {
  id: string;
  name: string;
  email?: string | null;
  emailVerified?: boolean;
}

export interface SocialPerson {
  id: string;
  name: string;
}

export interface SocialState {
  friends: SocialPerson[];
  incoming: SocialPerson[];
  outgoing: SocialPerson[];
  blocked: SocialPerson[];
}

export interface KinChannel {
  id: string;
  name: string;
}

export interface KinGroup {
  id: string;
  name: string;
  type: 'server' | 'dm' | 'pod';
  owner: string;
  roles: Record<string, 'owner' | 'moderator' | 'member'>;
  members: string[];
  names: Record<string, string>;
  online: string[];
  channels: KinChannel[];
}

export interface KinMessage {
  id: string;
  authorId: string;
  author: string;
  text: string;
  bot?: boolean;
  at: number;
}

export interface KinAgentLog {
  id: string;
  q: string;
  by: string;
  byId?: string;
  answered: boolean;
  at: number;
}

export interface KinAgent {
  id: string;
  groupId: string;
  name: string;
  instructions: string;
  mode: 'builtin' | 'model';
  model: string;
  temperature: number;
  threshold: number;
  examples: { id: string; q: string; a: string }[];
  items: { text: string; by: string; done: boolean }[];
  log: KinAgentLog[];
}

export interface KinPlugin {
  id: string;
  groupId: string;
  name: string;
  command: string;
  url: string;
  help: string;
}

export interface KinTicket {
  id: string;
  groupId: string;
  title: string;
  status: 'todo' | 'doing' | 'done';
  assignee: string;
  comments: { by: string; text: string; at: number }[];
  subtasks: { text: string; done: boolean }[];
}

export interface KinSprint {
  id: string;
  ownerId: string;
  owner: string;
  title: string;
  brief: string;
  stipend: number;
  status: 'open' | 'in_progress' | 'submitted' | 'changes' | 'completed';
  applicants?: { id: string; name: string }[];
  applied?: boolean;
  applicantCount: number;
  worker?: { id: string; name: string };
  submission?: string;
  review?: string;
}

export interface SimScenario {
  id: string;
  title: string;
  role: string;
  brief: string;
  fnName: string;
  starterCode: string;
  publicTests: { name: string; args: unknown[]; expected: unknown }[];
  hiddenTestCount: number;
}

export interface SimAttempt {
  id: string;
  scenarioId: string;
  passed: boolean;
  score: number;
  feedback: string;
  results: { name: string; hidden: boolean; pass: boolean; message: string }[];
  error?: string | null;
  at: number;
}

export interface KinPod {
  id: string;
  name: string;
  groupId: string;
  channelId: string;
  members: { id: string; name: string; track: string; level: string }[];
  starterTicketId: string;
  createdAt: number;
}

export interface DossierEntry {
  id: string;
  source: string;
  title: string;
  score: number;
  summary: string;
  evidence: Record<string, unknown>;
  shared: boolean;
  at: number;
}

export interface DossierProfile {
  userId: string;
  userName: string;
  shareToken: string;
  entries: DossierEntry[];
}

export async function api<T = Record<string, unknown>>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET',
  body?: unknown
): Promise<T> {
  const r = await fetch('/api' + path, {
    method,
    headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${r.status})`);
  }
  return data as T;
}
