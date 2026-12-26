import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  CreditCard,
  FolderKanban,
  Inbox,
  Kanban,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { AdminOverview } from '../../hooks/useBilling';
import {
  api,
  BillingConfig,
  CatalogItem,
  Entitlement,
  PaymentReceipt,
  ProjectInvite,
  ProjectNotebook,
} from '../../lib/kinApi';
import { KinBrand } from '../KinBrand';
import { SprintBoardView } from './SprintBoardView';
import { ChatCallsView } from './ChatCallsView';
import { AgentsPluginsView } from './AgentsPluginsView';
import { SimPodsDossierView } from './SimPodsDossierView';
import { PeopleAccountView } from './PeopleAccountView';
import { ProjectNotebookViews } from '../notebook/ProjectNotebookViews';
import { BillingView } from '../billing/BillingView';
import { AdminPanelView } from '../billing/AdminPanelView';
import { UpgradeModal } from '../billing/UpgradeModal';
import { ProtectedRoute } from '../auth/ProtectedRoute';

type NavTab = 'notebook' | 'sprints' | 'chat' | 'agents' | 'sim' | 'billing' | 'admin' | 'people';

interface WorkspaceShellProps {
  onOpenFolio: () => void;
  newlyIssuedKey: string | null;
  onDismissKey: () => void;
  // Projects & Invites hooks
  projects: ProjectNotebook[];
  activeProject: ProjectNotebook | null;
  activeProjectId: string | null;
  loadingProjects: boolean;
  onSelectProject: (id: string) => void;
  onCreateProject: (payload: { title: string; description?: string; coverColor?: string; tag?: string }) => Promise<ProjectNotebook>;
  onUpdateProject: (pid: string, patch: Record<string, unknown>) => Promise<unknown>;
  onAddTask: (pid: string, payload: Record<string, unknown>) => Promise<unknown>;
  onUpdateTask: (pid: string, tid: string, patch: Record<string, unknown>) => Promise<unknown>;
  onAddUpdate: (pid: string, text: string, internalOnly?: boolean) => Promise<unknown>;
  onUpdateRole: (pid: string, uid: string, role: string) => Promise<unknown>;
  onUpdateClientRequest: (pid: string, rid: string, patch: { status?: string; teamReply?: string }) => Promise<unknown>;
  incomingInvites: ProjectInvite[];
  onSendInvite: (pid: string, username: string, role: string) => Promise<unknown>;
  onRespondInvite: (iid: string, accept: boolean) => Promise<unknown>;
  // Billing & Admin
  config: BillingConfig;
  currencySymbol: string;
  razorpayMode: 'live' | 'sandbox';
  catalog: CatalogItem[];
  entitlements: Entitlement[];
  receipts: PaymentReceipt[];
  adminData: AdminOverview | null;
  hasAccess: (key: string) => boolean;
  onRefreshBilling: () => Promise<void>;
  onRefreshAdmin: () => Promise<void>;
}

const COVER_SWATCHES = ['#5267FF', '#10B981', '#EC4899', '#F59E0B', '#8B5CF6', '#17191E'];

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  onOpenFolio,
  newlyIssuedKey,
  onDismissKey,
  projects,
  activeProject,
  activeProjectId,
  loadingProjects,
  onSelectProject,
  onCreateProject,
  onUpdateProject,
  onAddTask,
  onUpdateTask,
  onAddUpdate,
  onUpdateRole,
  onUpdateClientRequest,
  incomingInvites,
  onSendInvite,
  onRespondInvite,
  config,
  currencySymbol,
  razorpayMode,
  catalog,
  entitlements,
  receipts,
  adminData,
  hasAccess,
  onRefreshBilling,
  onRefreshAdmin,
}) => {
  const { user, groups, activeGroupId, selectGroup, social, refreshAll, notify } = useKin();

  const [nav, setNav] = useState<NavTab>('notebook');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showInvitesDrawer, setShowInvitesDrawer] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [projForm, setProjForm] = useState({ title: '', description: '', coverColor: '#5267FF', tag: 'Sprint' });

  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [upgradeItem, setUpgradeItem] = useState<CatalogItem | null>(null);

  // Keyboard shortcuts (⌘K to focus search, Alt+1..6 to flip notebook sections)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('kin-global-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!user) return null;

  const railItems: { key: NavTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { key: 'notebook', label: 'Project Notebooks', icon: FolderKanban, badge: projects.length || undefined },
    { key: 'sprints', label: 'Sprint Plan & Tickets', icon: Kanban },
    { key: 'chat', label: 'Chat & Calls', icon: MessageSquare },
    { key: 'agents', label: 'Agents & Plugins', icon: Bot },
    { key: 'sim', label: 'Work Sim, Pods & Dossier', icon: Terminal },
    { key: 'billing', label: 'Plans & Billing', icon: CreditCard },
    ...(user.isAdmin ? [{ key: 'admin' as NavTab, label: 'Admin Panel', icon: Shield }] : []),
    { key: 'people', label: 'Friends & Security', icon: Users, badge: social.incoming.length || undefined },
  ];

  const filteredProjects = projects.filter(p => !searchQuery.trim() || p.title.toLowerCase().includes(searchQuery.toLowerCase()));

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#F7F6F2] text-[#17191E]">
      <div className="space-y-4 overflow-y-auto p-3.5">
        {/* Dynamic Brand Header (updates live from Admin Config) */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KinBrand variant="icon" className="h-7 w-7 rounded-lg" />
            <span className="font-bold tracking-tight text-sm text-[#17191E]">{config.appName}</span>
            {user.isAdmin && (
              <span className="rounded bg-[#5267FF]/12 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#5267FF]">
                ADMIN
              </span>
            )}
          </div>
          <button
            type="button"
            className="lg:hidden rounded p-1 text-[#555D70]"
            onClick={() => setMobileMenu(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Invites & Requests Bookmark Button */}
        <button
          type="button"
          onClick={() => setShowInvitesDrawer(v => !v)}
          className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
            incomingInvites.length > 0
              ? 'border-[#5267FF]/40 bg-[#5267FF]/10 text-[#17191E]'
              : 'border-[#E5E2D9] bg-[#FFFEFB] text-[#374151] hover:bg-white'
          }`}
        >
          <span className="flex items-center gap-2">
            <Inbox className="h-3.5 w-3.5 text-[#5267FF]" />
            Requests &amp; Invites
          </span>
          {incomingInvites.length > 0 && (
            <span className="rounded-full bg-[#5267FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
              {incomingInvites.length}
            </span>
          )}
        </button>

        {showInvitesDrawer && (
          <div className="rounded-xl border border-[#E5E2D9] bg-white p-2.5 space-y-2 text-xs shadow-xs">
            <div className="font-mono text-[10px] font-semibold uppercase text-[#6B7280]">Project Invites Inbox</div>
            {incomingInvites.length === 0 ? (
              <p className="text-[11px] text-[#6B7280]">No pending project invites.</p>
            ) : (
              incomingInvites.map(inv => (
                <div key={inv.id} className="rounded-lg border border-[#E5E2D9] bg-[#FAF9F5] p-2 space-y-1.5">
                  <div className="font-semibold text-[#17191E]">{inv.projectTitle}</div>
                  <div className="text-[11px] text-[#555D70]">
                    From <strong>@{inv.fromUserName}</strong> · Role: <span className="font-mono text-[#5267FF]">{inv.role}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="kin-btn-primary flex-1 !py-1 text-[11px]"
                      onClick={async () => {
                        await onRespondInvite(inv.id, true);
                        notify(`Joined ${inv.projectTitle} as ${inv.role}`);
                        setNav('notebook');
                      }}
                    >
                      <Check className="h-3 w-3" /> Accept
                    </button>
                    <button
                      type="button"
                      className="kin-btn-ghost flex-1 !py-1 text-[11px]"
                      onClick={async () => {
                        await onRespondInvite(inv.id, false);
                        notify('Invite declined');
                      }}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Project Notebooks List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8B877D]">
              Project Notebooks ({projects.length})
            </span>
            <button
              type="button"
              onClick={() => setShowNewProject(v => !v)}
              className="rounded p-0.5 text-[#5267FF] hover:bg-[#5267FF]/10"
              title="New Project Notebook"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {showNewProject && (
            <form
              className="rounded-xl border border-[#E5E2D9] bg-white p-2.5 space-y-2 shadow-xs"
              onSubmit={async e => {
                e.preventDefault();
                try {
                  await onCreateProject(projForm);
                  setProjForm({ title: '', description: '', coverColor: '#5267FF', tag: 'Sprint' });
                  setShowNewProject(false);
                  setNav('notebook');
                  notify('Project Notebook created!');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input
                className="kin-input !py-1 !text-xs"
                placeholder="Project title (e.g. Spring Launch)"
                value={projForm.title}
                onChange={e => setProjForm(p => ({ ...p, title: e.target.value }))}
                required
              />
              <input
                className="kin-input !py-1 !text-xs"
                placeholder="Short description"
                value={projForm.description}
                onChange={e => setProjForm(p => ({ ...p, description: e.target.value }))}
              />
              <div className="flex items-center gap-1.5">
                {COVER_SWATCHES.map(hex => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setProjForm(p => ({ ...p, coverColor: hex }))}
                    className={`h-4 w-4 rounded-full border ${projForm.coverColor === hex ? 'ring-2 ring-offset-1 ring-[#17191E]' : 'border-black/15'}`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <button type="submit" className="kin-btn-primary w-full !py-1 text-xs">
                Create Notebook
              </button>
            </form>
          )}

          {loadingProjects ? (
            <div className="space-y-1.5 px-1">
              <div className="paper-skeleton h-7 rounded-md" />
              <div className="paper-skeleton h-7 rounded-md" />
            </div>
          ) : filteredProjects.length === 0 ? (
            <button
              type="button"
              onClick={() => setShowNewProject(true)}
              className="w-full rounded-lg border border-dashed border-[#D5D1C5] py-3 text-xs text-[#6B7280] hover:border-[#5267FF] hover:text-[#5267FF]"
            >
              + Create first Project Notebook
            </button>
          ) : (
            filteredProjects.map(p => {
              const selected = nav === 'notebook' && p.id === activeProjectId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(p.id);
                    setNav('notebook');
                    setMobileMenu(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    selected ? 'bg-white font-semibold text-[#17191E] shadow-xs border border-[#E5E2D9]' : 'text-[#374151] hover:bg-white/70'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: p.coverColor }} />
                  <span className="truncate flex-1">{p.title}</span>
                  <span className="font-mono text-[9.5px] text-[#9CA3AF]">{p.tasks.length}</span>
                </button>
              );
            })
          )}
        </div>

        {/* Workspace Sections (Mobile & Quick Access) */}
        <div className="space-y-0.5 border-t border-[#E5E2D9] pt-3">
          <div className="px-1 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8B877D]">
            Modules
          </div>
          {railItems.map(item => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setNav(item.key);
                setMobileMenu(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                nav === item.key ? 'bg-[#17191E] text-white' : 'text-[#374151] hover:bg-white/70'
              }`}
            >
              <span className="flex items-center gap-2">
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="font-mono text-[10px] opacity-75">{item.badge}</span>
              )}
            </button>
          ))}
        </div>

        {/* Groups, Channels & Direct Messages */}
        <div className="space-y-1 border-t border-[#E5E2D9] pt-3">
          <div className="flex items-center justify-between px-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8B877D]">
              Channels &amp; DMs ({groups.length})
            </span>
            <button
              type="button"
              onClick={() => setShowNewGroup(v => !v)}
              className="rounded p-0.5 text-[#5267FF] hover:bg-[#5267FF]/10"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          {showNewGroup && (
            <form
              className="rounded-lg border border-[#E5E2D9] bg-white p-2 space-y-1.5"
              onSubmit={async e => {
                e.preventDefault();
                try {
                  const g = await api<{ id: string }>('/chat/groups', 'POST', {
                    name: groupName,
                    members: groupMembers.split(',').map(s => s.trim()).filter(Boolean),
                  });
                  setGroupName('');
                  setGroupMembers('');
                  setShowNewGroup(false);
                  await refreshAll();
                  selectGroup(g.id);
                  setNav('chat');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input className="kin-input !py-1 !text-xs" placeholder="Group name" value={groupName} onChange={e => setGroupName(e.target.value)} required />
              <input className="kin-input !py-1 !text-xs" placeholder="Friends (comma sep)" value={groupMembers} onChange={e => setGroupMembers(e.target.value)} />
              <button type="submit" className="kin-btn-primary w-full !py-1 text-xs">Create</button>
            </form>
          )}
          {groups.map(g => {
            const title = g.type === 'dm' ? '@' + g.members.filter(m => m !== user.id).map(m => g.names[m]).join(', ') : `# ${g.name}`;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  selectGroup(g.id);
                  setNav('chat');
                  setMobileMenu(false);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs ${
                  nav === 'chat' && g.id === activeGroupId ? 'bg-white font-semibold text-[#5267FF] shadow-xs' : 'text-[#4B5263] hover:bg-white/60'
                }`}
              >
                <span className="truncate">{title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom: 3D Folio Edition + User Pill */}
      <div className="border-t border-[#E5E2D9] p-3 space-y-2">
        <button type="button" onClick={onOpenFolio} className="kin-btn-ghost w-full !py-1.5 text-xs">
          <BookOpen className="h-3.5 w-3.5 text-[#5267FF]" /> 3D Folio Edition
        </button>
        <div className="flex items-center justify-between px-1 text-xs">
          <span className="font-mono font-semibold text-[#17191E] truncate">@{user.name}</span>
          <button type="button" onClick={() => refreshAll()} className="text-[#6B7280] hover:text-[#17191E]" title="Sync">
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F7F6F2]">
      {/* ClickUp-inspired Left Dark Icon Rail (Desktop) */}
      <nav className="hidden w-14 shrink-0 flex-col items-center justify-between bg-[#17191E] py-3 text-white/70 lg:flex">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setNav('notebook')}
            className="mb-2 rounded-xl p-1 hover:bg-white/10"
            title={config.appName}
          >
            <KinBrand variant="icon" className="h-8 w-8 rounded-lg" />
          </button>
          {railItems.map(item => (
            <button
              key={item.key}
              type="button"
              onClick={() => setNav(item.key)}
              title={item.label}
              className={`relative rounded-lg p-2.5 transition ${
                nav === item.key ? 'bg-[#5267FF] text-white shadow-sm' : 'hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.badge !== undefined && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onOpenFolio}
          title="3D Folio Edition"
          className="rounded-lg p-2.5 text-[#C5A059] hover:bg-white/10"
        >
          <BookOpen className="h-4 w-4" />
        </button>
      </nav>

      {/* Tactile Paper Sidebar (Desktop) */}
      <aside className="hidden w-60 shrink-0 border-r border-[#E5E2D9] lg:block">{sidebarBody}</aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-40 flex bg-black/45 lg:hidden" onClick={() => setMobileMenu(false)}>
          <div className="h-full w-72 max-w-[85vw] shadow-2xl" onClick={e => e.stopPropagation()}>
            {sidebarBody}
          </div>
        </div>
      )}

      {/* Main Ruled Paper Workspace Canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Utility Search Bar (ClickUp/Jira style) */}
        <header className="flex items-center justify-between gap-3 border-b border-[#E5E2D9] bg-[#FFFEFB]/95 px-4 py-2.5 backdrop-blur-xs">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              className="rounded-md p-1.5 text-[#374151] hover:bg-[#F1EFE8] lg:hidden"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                id="kin-global-search"
                className="kin-input !py-1.5 !pl-8 !pr-12 !text-xs w-64 bg-[#F7F6F2]"
                placeholder={`Search ${config.appName} projects...`}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[#D5D1C5] bg-white px-1 font-mono text-[10px] text-[#6B7280]">
                ⌘K
              </kbd>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!hasAccess('pro_suite') && catalog[0] && (
              <button
                type="button"
                onClick={() => setUpgradeItem(catalog.find(c => c.key === 'pro_suite') || catalog[0])}
                className="kin-btn-primary !py-1.5 text-xs"
              >
                Upgrade Pro
              </button>
            )}
            <button
              type="button"
              onClick={() => setNav('people')}
              className="rounded-full border border-[#E5E2D9] bg-[#F7F6F2] px-2.5 py-1 font-mono text-xs text-[#17191E] hover:bg-white"
            >
              @{user.name}
            </button>
          </div>
        </header>

        {/* Newly Generated Auth Key Banner (after onboarding / Google signup / recovery) */}
        {newlyIssuedKey && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-950">
            <div className="flex flex-wrap items-center gap-2">
              <strong>Save your Auth Key:</strong>
              <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px]">{newlyIssuedKey}</code>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="kin-btn-ghost !py-0.5 text-[11px]"
                onClick={() => {
                  navigator.clipboard.writeText(newlyIssuedKey).catch(() => {});
                  notify('Auth Key copied');
                }}
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
              <button type="button" onClick={onDismissKey} className="text-emerald-800 hover:underline">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Notebook Content Area */}
        <main className="notebook-paper flex-1 overflow-y-auto p-4 sm:p-6">
          <div key={nav + (activeProjectId || '')} className="page-turn-enter mx-auto max-w-6xl">
            {nav === 'notebook' && (
              activeProject ? (
                <ProjectNotebookViews
                  project={activeProject}
                  currentUserId={user.id}
                  hasGanttAi={hasAccess('feature_gantt_ai')}
                  ganttCatalogItem={catalog.find(c => c.key === 'feature_gantt_ai')}
                  onAddTask={onAddTask}
                  onUpdateTask={onUpdateTask}
                  onAddUpdate={onAddUpdate}
                  onSendInvite={onSendInvite}
                  onUpdateRole={onUpdateRole}
                  onUpdateClientRequest={onUpdateClientRequest}
                  onUpdateProject={onUpdateProject}
                  onRequestUpgrade={setUpgradeItem}
                  notify={notify}
                />
              ) : (
                <div className="notebook-sheet p-10 text-center space-y-3">
                  <h2 className="text-lg font-bold text-[#17191E]">Create Your First {config.appName} Project Notebook</h2>
                  <p className="mx-auto max-w-md text-xs text-[#555D70]">
                    Every notebook includes List, Board, Gantt Timeline, Calendar, Team Roles, and an auto-generated Client Access ID for stakeholders.
                  </p>
                  <button type="button" className="kin-btn-primary" onClick={() => setShowNewProject(true)}>
                    <Plus className="h-4 w-4" /> New Project Notebook
                  </button>
                </div>
              )
            )}

            {nav === 'sprints' && <SprintBoardView onCreateGroupClick={() => setShowNewGroup(true)} />}
            {nav === 'chat' && <ChatCallsView />}
            {nav === 'agents' && (
              <AgentsPluginsView
                catalog={catalog}
                currencySymbol={currencySymbol}
                hasAccess={hasAccess}
                onRequestUpgrade={setUpgradeItem}
              />
            )}
            {nav === 'sim' && <SimPodsDossierView onOpenBoard={() => setNav('sprints')} />}
            {nav === 'billing' && (
              <BillingView
                config={config}
                currencySymbol={currencySymbol}
                razorpayMode={razorpayMode}
                catalog={catalog}
                entitlements={entitlements}
                receipts={receipts}
                onSelectUpgrade={setUpgradeItem}
              />
            )}
            {nav === 'admin' && (
              <ProtectedRoute
                isAuthenticated={!!user}
                isLoading={false}
                requireAdmin
                isAdmin={!!user.isAdmin}
                fallback={null}
              >
                <AdminPanelView
                  adminData={adminData}
                  onRefresh={async () => {
                    await Promise.all([onRefreshBilling(), onRefreshAdmin()]);
                  }}
                  notify={notify}
                />
              </ProtectedRoute>
            )}
            {nav === 'people' && <PeopleAccountView onOpenChat={() => setNav('chat')} />}
          </div>
        </main>
      </div>

      {/* Global Razorpay + Coupon Upgrade Modal */}
      <UpgradeModal
        item={upgradeItem}
        config={config}
        currencySymbol={currencySymbol}
        onClose={() => setUpgradeItem(null)}
        onUnlocked={async () => {
          await Promise.all([onRefreshBilling(), onRefreshAdmin()]);
        }}
        notify={notify}
      />
    </div>
  );
};
