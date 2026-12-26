import React, { Suspense, useState } from 'react';
import { KinProvider, useKin } from './context/KinContext';
import { LandingAuthView } from './components/workspace/LandingAuthView';
import { WorkspaceShell } from './components/workspace/WorkspaceShell';

// Lazy-load the 3D Book Folio so the primary Sprint Plan & PM web app loads instantly
const FolioShowcase = React.lazy(() => import('./components/FolioShowcase'));

const KinRouter: React.FC = () => {
  const { user, loadingAuth, toast } = useKin();
  const [folioMode, setFolioMode] = useState(false);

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
        <div className="flex h-screen w-full items-center justify-center bg-[#F6F7FA] font-mono text-xs text-[#555D70]">
          Loading KIN workspace…
        </div>
      ) : user ? (
        <WorkspaceShell onOpenFolio={() => setFolioMode(true)} />
      ) : (
        <LandingAuthView onOpenFolio={() => setFolioMode(true)} />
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
