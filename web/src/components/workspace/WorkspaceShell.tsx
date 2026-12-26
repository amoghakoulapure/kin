import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Kanban,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { useKin } from '../../context/KinContext';
import { api } from '../../lib/kinApi';
import { KinBrand } from '../KinBrand';
import { SprintBoardView } from './SprintBoardView';
import { ChatCallsView } from './ChatCallsView';
import { AgentsPluginsView } from './AgentsPluginsView';
import { SimPodsDossierView } from './SimPodsDossierView';
import { PeopleAccountView } from './PeopleAccountView';

type NavTab = 'sprints' | 'chat' | 'agents' | 'sim' | 'people';

interface WorkspaceShellProps {
  onOpenFolio: () => void;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({ onOpenFolio }) => {
  const {
    user,
    groups,
    activeGroupId,
    selectGroup,
    social,
    tickets,
    sprints,
    refreshAll,
    notify,
  } = useKin();

  const [nav, setNav] = useState<NavTab>('sprints');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState('');

  if (!user) return null;

  const navItems: { key: NavTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { key: 'sprints', label: 'Sprint Plan & Board', icon: Kanban, badge: tickets.length + sprints.length || undefined },
    { key: 'chat', label: 'Chat & Calls', icon: MessageSquare },
    { key: 'agents', label: 'Agents & Plugins', icon: Bot },
    { key: 'sim', label: 'Work Sim, Pods & Dossier', icon: Terminal },
    { key: 'people', label: 'Friends & Security', icon: Users, badge: social.incoming.length || undefined },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="space-y-5 overflow-y-auto p-4">
        {/* Brand */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KinBrand variant="wordmark" className="h-6 w-auto" />
          </div>
          <button
            type="button"
            className="lg:hidden rounded-md p-1 text-[#555D70] hover:bg-[#F1F3F8]"
            onClick={() => setMobileMenu(false)}
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Signed-in identity pill */}
        <div className="flex items-center justify-between rounded-lg border border-[#E4E7EE] bg-[#F8F9FC] px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <KinBrand variant="icon" className="h-6 w-6 rounded-md shrink-0" />
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#17191E]">@{user.name}</div>
              <div className="font-mono text-[10px] text-emerald-600">● Online</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refreshAll()}
            className="rounded p-1 text-[#6B7280] hover:bg-white hover:text-[#17191E]"
            title="Refresh workspace"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Primary README Module Navigation */}
        <nav className="space-y-1">
          <div className="px-2 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            Workspace
          </div>
          {navItems.map(item => {
            const active = nav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setNav(item.key);
                  setMobileMenu(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition ${
                  active
                    ? 'bg-[#5267FF]/10 text-[#5267FF]'
                    : 'text-[#374151] hover:bg-[#F1F3F8] hover:text-[#17191E]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-[#17191E]/8 px-1.5 py-0.5 font-mono text-[10px] text-[#374151]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Groups, Pods & Direct Messages */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Groups &amp; Pods ({groups.length})
            </span>
            <button
              type="button"
              onClick={() => setShowNewGroup(v => !v)}
              className="rounded p-0.5 text-[#5267FF] hover:bg-[#5267FF]/10"
              title="Create group"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {showNewGroup && (
            <form
              className="rounded-lg border border-[#E4E7EE] bg-[#FAFBFD] p-2.5 space-y-2"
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
                  notify('Group created');
                } catch (err) {
                  notify((err as Error).message);
                }
              }}
            >
              <input
                className="kin-input !py-1 !text-xs"
                placeholder="Group name"
                value={groupName}
                onChange={e => setGroupName(e.target.value)}
                required
              />
              <input
                className="kin-input !py-1 !text-xs"
                placeholder="Friends (comma separated)"
                value={groupMembers}
                onChange={e => setGroupMembers(e.target.value)}
              />
              <button type="submit" className="kin-btn-primary w-full !py-1 text-xs">
                Create Group
              </button>
            </form>
          )}

          <div className="space-y-0.5">
            {groups.length === 0 && (
              <p className="px-2 text-xs text-[#6B7280]">No groups yet — click + to create one.</p>
            )}
            {groups.map(g => {
              const title =
                g.type === 'dm'
                  ? '@' + g.members.filter(m => m !== user.id).map(m => g.names[m]).join(', ')
                  : g.name;
              const selected = g.id === activeGroupId;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    selectGroup(g.id);
                    setMobileMenu(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    selected
                      ? 'bg-[#17191E] font-medium text-white'
                      : 'text-[#374151] hover:bg-[#F1F3F8]'
                  }`}
                >
                  <span className="truncate">{title}</span>
                  <span
                    className={`font-mono text-[10px] ${selected ? 'text-[#8290FF]' : 'text-[#9CA3AF]'}`}
                  >
                    {g.type === 'pod' ? 'POD' : g.type === 'dm' ? 'DM' : g.members.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Optional 3D Folio Mode Link */}
      <div className="border-t border-[#E4E7EE] p-3">
        <button
          type="button"
          onClick={onOpenFolio}
          className="kin-btn-ghost w-full justify-center text-xs"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#5267FF]" />
          Open 3D Folio Mode
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F6F7FA]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E4E7EE] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div
          className="fixed inset-0 z-40 flex bg-black/40 lg:hidden"
          onClick={() => setMobileMenu(false)}
        >
          <div className="h-full w-72 max-w-[85vw] shadow-xl" onClick={e => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Mobile / Context Header */}
        <header className="flex items-center justify-between border-b border-[#E4E7EE] bg-white px-4 py-2.5 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md p-1.5 text-[#374151] hover:bg-[#F1F3F8] lg:hidden"
              onClick={() => setMobileMenu(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <KinBrand variant="wordmark" className="h-5 w-auto" />
            </div>
            <span className="hidden lg:inline-block font-mono text-xs text-[#6B7280]">
              KIN · {navItems.find(n => n.key === nav)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenFolio}
              className="kin-btn-ghost !py-1 text-xs hidden sm:inline-flex"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#5267FF]" /> 3D Folio
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Canvas */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-6xl">
            {nav === 'sprints' && (
              <SprintBoardView onCreateGroupClick={() => setShowNewGroup(true)} />
            )}
            {nav === 'chat' && <ChatCallsView />}
            {nav === 'agents' && <AgentsPluginsView />}
            {nav === 'sim' && <SimPodsDossierView onOpenBoard={() => setNav('sprints')} />}
            {nav === 'people' && <PeopleAccountView onOpenChat={() => setNav('chat')} />}
          </div>
        </main>
      </div>
    </div>
  );
};
