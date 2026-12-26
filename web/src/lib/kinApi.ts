export interface KinUser {
  id: string;
  name: string;
  email?: string | null;
  emailVerified?: boolean;
  googleEmail?: string | null;
  authKeyHint?: string | null;
  hasBackupPassword?: boolean;
  isAdmin?: boolean;
  cohort?: string;
}

export interface BillingConfig {
  appName: string;
  tagline: string;
  currency: 'INR' | 'USD' | 'EUR';
  supportEmail: string;
  paywallTitle: string;
  paywallCopy: string;
}

export interface CatalogItem {
  key: string;
  kind: 'agent' | 'feature' | 'bundle';
  name: string;
  description: string;
  icon: string;
  badge: string;
  priceInr: number;
  displayPrice?: number;
  currency?: string;
  billingMode: 'one_time' | 'subscription';
  intervalDays?: number | null;
  unlocks: string[];
  visible: boolean;
  active: boolean;
  unlocked?: boolean;
}

export interface Entitlement {
  id: string;
  userId: string;
  itemKey: string;
  source: string;
  orderId?: string | null;
  grantId?: string | null;
  expiresAt?: number | null;
  status: 'active' | 'revoked';
  note?: string;
  at: number;
}

export interface PaymentReceipt {
  id: string;
  userId: string;
  userName: string;
  itemKey: string;
  itemName: string;
  billingMode: string;
  currency: string;
  baseAmount: number;
  discountAmount: number;
  finalAmount: number;
  couponCode?: string | null;
  status: 'pending' | 'paid' | 'failed' | 'refunded' | 'disputed';
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  at: number;
  updatedAt: number;
}

export interface CouponItem {
  code: string;
  type: 'percent' | 'flat' | 'trial' | 'free100';
  value: number;
  trialDays: number;
  globalLimit: number;
  perUserLimit: number;
  expiresAt: number;
  eligibleItems: string[];
  paused: boolean;
  redemptions: number;
}

export interface AdminGrant {
  id: string;
  targetType: 'user' | 'cohort';
  targetValue: string;
  itemKey: string;
  note: string;
  expiresAt?: number | null;
  grantedBy: string;
  at: number;
  revokedAt?: number | null;
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  details: Record<string, unknown>;
  at: number;
}

export interface ProjectTask {
  id: string;
  key: string;
  title: string;
  status: 'todo' | 'in_progress' | 'review' | 'done';
  stage: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  assignee: string;
  startDate: string;
  dueDate: string;
  tags: string[];
  subtasks: { text: string; done: boolean }[];
  comments: { by: string; text: string; at: number }[];
  internalOnly?: boolean;
  color: string;
}

export interface ClientFeatureRequest {
  id: string;
  title: string;
  description: string;
  kind: 'Feature' | 'Bug' | 'Change';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  attachmentNote: string;
  submittedBy: string;
  status: 'Under Review' | 'Planned' | 'Completed';
  teamReply: string;
  at: number;
}

export interface ProjectNotebook {
  id: string;
  title: string;
  description: string;
  coverColor: string;
  tag: string;
  ownerId: string;
  clientAccessId: string;
  clientPasscode?: string | null;
  buildStatus: string;
  meetingRoomUrl?: string | null;
  members: { id: string; name: string; role: string; joinedAt: number }[];
  tasks: ProjectTask[];
  updates: { id: string; author: string; text: string; internalOnly: boolean; at: number }[];
  featureRequests: ClientFeatureRequest[];
  createdAt: number;
}

export interface ProjectInvite {
  id: string;
  projectId: string;
  projectTitle: string;
  projectColor: string;
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  role: string;
  status: 'pending' | 'accepted' | 'declined';
  at: number;
}

export interface ClientPortalData {
  id: string;
  title: string;
  description: string;
  coverColor: string;
  tag: string;
  clientAccessId: string;
  buildStatus: string;
  meetingRoomUrl: string;
  progressPct: number;
  team: { name: string; role: string }[];
  tasks: ProjectTask[];
  updates: { id: string; author: string; text: string; at: number }[];
  featureRequests: ClientFeatureRequest[];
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
  body?: unknown,
  extraHeaders?: Record<string, string>
): Promise<T> {
  const r = await fetch('/api' + path, {
    method,
    headers: {
      ...(method === 'GET' ? {} : { 'content-type': 'application/json' }),
      ...(extraHeaders || {}),
    },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${r.status})`);
  }
  return data as T;
}
