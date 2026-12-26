import React, { Suspense, useState } from 'react';
import { KinProvider, useKin } from './context/KinContext';
import { useBilling } from './hooks/useBilling';
import { useClientPortal, useInvites, useProjects } from './hooks/useProjects';
import { NotebookAuthCover } from './components/auth/NotebookAuthCover';
import { ClientPortalView } from './components/client/ClientPortalView';
import { WorkspaceShell } from './components/workspace/WorkspaceShell';

// Lazy-load the 3D Book Folio so the primary notebook workspace loads instantly
const FolioShowcase = React.lazy(() => import('./components/FolioShowcase'));

const KinRouter: React.FC = () => {
  const { user, loadingAuth, toast, notify } = useKin();
  const [folioMode, setFolioMode] = useState(false);
  const [newlyIssuedKey, setNewlyIssuedKey] = useState<string | null>(null);

  const billing = useBilling(!!user, !!user?.isAdmin);
  const proj = useProjects(!!user);
  const invites = useInvites(!!user);
  const clientPortal = useClientPortal();

  if (folioMode) {
    return (
      <Suspense
        fallback={
          <div className="flex h-screen w-full items-center justify-center bg-[#EAE4D7] font-mono text-xs uppercase tracking-[0.15em] text-[#231F1D]">
            Opening 3D Folio…
          </div>
        }
      >
        <FolioShowcase onExitFolio={() => setFolioMode(false)} />
      </Suspense>
    );
  }

  // Dedicated Client Portal mode (entered via Client Project ID without team login)
  if (clientPortal.portal) {
    return (
      <>
        {toast && (
          <div role="status" className="fixed bottom-5 right-5 z-50 rounded-lg bg-[#17191E] px-4 py-2.5 text-xs font-medium text-white shadow-xl">
            {toast}
          </div>
        )}
        <ClientPortalView
          portal={clientPortal.portal}
          appName={billing.config.appName}
          onSubmitRequest={clientPortal.submitFeatureRequest}
          onExit={clientPortal.exitPortal}
          notify={notify}
        />
      </>
    );
  }

  return (
    <>
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-[#17191E]/15 bg-[#17191E] px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}

      {loadingAuth ? (
        <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-[#F7F6F2]">
          <div className="paper-skeleton h-8 w-44 rounded-lg" />
          <div className="font-mono text-xs text-[#6B7280]">Opening {billing.config.appName} notebook…</div>
        </div>
      ) : user ? (
        <WorkspaceShell
          onOpenFolio={() => setFolioMode(true)}
          newlyIssuedKey={newlyIssuedKey}
          onDismissKey={() => setNewlyIssuedKey(null)}
          projects={proj.projects}
          activeProject={proj.activeProject}
          activeProjectId={proj.activeProjectId}
          loadingProjects={proj.loadingProjects}
          onSelectProject={proj.setActiveProjectId}
          onCreateProject={proj.createProject}
          onUpdateProject={proj.updateProject}
          onAddTask={proj.addTask}
          onUpdateTask={proj.updateTask}
          onAddUpdate={proj.addUpdate}
          onUpdateRole={proj.updateMemberRole}
          onUpdateClientRequest={proj.updateClientRequest}
          incomingInvites={invites.incoming}
          onSendInvite={invites.sendInvite}
          onRespondInvite={async (iid, accept) => {
            await invites.respondInvite(iid, accept);
            if (accept) await proj.refreshProjects();
          }}
          config={billing.config}
          currencySymbol={billing.currencySymbol}
          razorpayMode={billing.razorpayMode}
          catalog={billing.catalog}
          entitlements={billing.entitlements}
          receipts={billing.receipts}
          adminData={billing.adminData}
          hasAccess={billing.hasAccess}
          onRefreshBilling={billing.refreshBilling}
          onRefreshAdmin={billing.refreshAdmin}
        />
      ) : (
        <NotebookAuthCover
          config={billing.config}
          onEnterClientPortal={async (id, pass, name) => {
            await clientPortal.openPortal(id, pass, name);
          }}
          onOpenFolio={() => setFolioMode(true)}
          onIssuedKey={setNewlyIssuedKey}
        />
      )}
    </>
  );
};

export default function App() {
  return (
    <KinProvider>
      <KinRouter />
    </KinProvider>
  );
}
