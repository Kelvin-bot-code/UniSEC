import React, { useEffect, useState, lazy, Suspense } from 'react';
import { UniProvider, useUni } from './context/UniContext';
import { Navbar } from './components/common/Navbar';
import { BottomNav, MainTab } from './components/common/BottomNav';
import { PosterBackground } from './components/common/PosterBackground';
import { CommunityHub } from './components/communities/CommunityHub';
import { Thread } from './types';

const ClassmateMatcher = lazy(() =>
  import('./components/matcher/ClassmateMatcher').then(m => ({ default: m.ClassmateMatcher }))
);
const CampusArena = lazy(() =>
  import('./components/arena/CampusArena').then(m => ({ default: m.CampusArena }))
);
const ProjectsHub = lazy(() =>
  import('./components/projects/ProjectsHub').then(m => ({ default: m.ProjectsHub }))
);
const CampusBingo = lazy(() =>
  import('./components/bingo/CampusBingo').then(m => ({ default: m.CampusBingo }))
);
const AnimeWorld = lazy(() =>
  import('./components/hangout/AnimeWorld').then(m => ({ default: m.AnimeWorld }))
);

const AuthModal = lazy(() =>
  import('./components/auth/AuthModal').then(m => ({ default: m.AuthModal }))
);
const VouchModal = lazy(() =>
  import('./components/auth/VouchModal').then(m => ({ default: m.VouchModal }))
);
const CoinLedgerModal = lazy(() =>
  import('./components/common/CoinLedgerModal').then(m => ({ default: m.CoinLedgerModal }))
);
const QRPassportModal = lazy(() =>
  import('./components/common/QRPassportModal').then(m => ({ default: m.QRPassportModal }))
);
const DatabaseModal = lazy(() =>
  import('./components/common/DatabaseModal').then(m => ({ default: m.DatabaseModal }))
);
const CreditLineModal = lazy(() =>
  import('./components/credit/CreditLineModal').then(m => ({ default: m.CreditLineModal }))
);
const AdminDashboardModal = lazy(() =>
  import('./components/admin/AdminDashboardModal').then(m => ({ default: m.AdminDashboardModal }))
);
const CommandPalette = lazy(() =>
  import('./components/common/CommandPalette').then(m => ({ default: m.CommandPalette }))
);

const TabLoader = () => (
  <div className="p-12 text-center text-xs font-mono-code text-slate-400">
    Loading module...
  </div>
);

const AppContent: React.FC = () => {
  const { isAuthenticated, isAuthReady } = useUni();
  const [activeTab, setActiveTab] = useState<MainTab>('communities');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isVouchOpen, setIsVouchOpen] = useState(false);
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [isQROpen, setIsQROpen] = useState(false);
  const [isDatabaseOpen, setIsDatabaseOpen] = useState(false);
  const [isCreditOpen, setIsCreditOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [pendingArenaThread, setPendingArenaThread] = useState<Thread | null>(null);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (isAuthenticated && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isAuthenticated]);

  const showMandatoryAuth = isAuthReady && !isAuthenticated;

  return (
    <div className="min-h-screen relative text-[#0B0F17] flex flex-col font-sans">
      {/* Editorial Typography Collage Wallpaper */}
      <PosterBackground />

      {/* Top Navbar */}
      <div className="relative z-40">
        <Navbar
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenVouch={() => isAuthenticated && setIsVouchOpen(true)}
          onOpenLedger={() => isAuthenticated && setIsLedgerOpen(true)}
          onOpenQR={() => isAuthenticated && setIsQROpen(true)}
          onOpenDatabase={() => setIsDatabaseOpen(true)}
          onOpenCredit={() => isAuthenticated && setIsCreditOpen(true)}
          onOpenAdmin={() => isAuthenticated && setIsAdminOpen(true)}
          onOpenCommand={() => isAuthenticated && setIsCommandOpen(true)}
        />
      </div>

      {/* Main Container — Locked until authenticated */}
      {!isAuthReady ? (
        <main className="relative flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-16 flex items-center justify-center">
          <div className="bg-white border-[3px] border-black shadow-[6px_6px_0_#000] rounded-2xl px-6 py-4 font-mono-code text-xs font-black text-black">
            Verifying Saveetha session...
          </div>
        </main>
      ) : isAuthenticated ? (
        <>
          <main className="relative flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-5 mb-28 sm:mb-32">
            <Suspense fallback={<TabLoader />}>
              {activeTab === 'communities' && (
                <CommunityHub
                  onShipThreadToArena={(thread) => {
                    setPendingArenaThread(thread);
                    setActiveTab('arena');
                  }}
                />
              )}
              {activeTab === 'matcher' && <ClassmateMatcher />}
              {activeTab === 'arena' && (
                <CampusArena
                  preselectedThread={pendingArenaThread}
                  onClearPreselectedThread={() => setPendingArenaThread(null)}
                />
              )}
              {activeTab === 'projects' && <ProjectsHub />}
              {activeTab === 'bingo' && <CampusBingo />}
              {activeTab === 'hangout' && <AnimeWorld />}
            </Suspense>
          </main>

          {/* Persistent Bottom Tab Bar */}
          <BottomNav
            activeTab={activeTab}
            onSelectTab={setActiveTab}
          />
        </>
      ) : (
        <main className="relative flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-10 flex items-center justify-center" />
      )}

      {/* Lazily Mounted Modals */}
      <Suspense fallback={null}>
        {(showMandatoryAuth || isAuthOpen) && (
          <AuthModal
            isOpen={true}
            required={showMandatoryAuth}
            onClose={() => setIsAuthOpen(false)}
          />
        )}
        {isAuthenticated && isVouchOpen && <VouchModal isOpen={isVouchOpen} onClose={() => setIsVouchOpen(false)} />}
        {isAuthenticated && isLedgerOpen && <CoinLedgerModal isOpen={isLedgerOpen} onClose={() => setIsLedgerOpen(false)} />}
        {isAuthenticated && isQROpen && <QRPassportModal isOpen={isQROpen} onClose={() => setIsQROpen(false)} />}
        {isDatabaseOpen && <DatabaseModal isOpen={isDatabaseOpen} onClose={() => setIsDatabaseOpen(false)} />}
        {isAuthenticated && isCreditOpen && <CreditLineModal isOpen={isCreditOpen} onClose={() => setIsCreditOpen(false)} />}
        {isAuthenticated && isAdminOpen && <AdminDashboardModal isOpen={isAdminOpen} onClose={() => setIsAdminOpen(false)} />}
        {isAuthenticated && isCommandOpen && (
          <CommandPalette
            isOpen={isCommandOpen}
            onClose={() => setIsCommandOpen(false)}
            onSelectTab={setActiveTab}
            onOpenModal={(modal) => {
              if (modal === 'auth') setIsAuthOpen(true);
              if (modal === 'vouch') setIsVouchOpen(true);
              if (modal === 'ledger') setIsLedgerOpen(true);
              if (modal === 'qr') setIsQROpen(true);
              if (modal === 'database') setIsDatabaseOpen(true);
              if (modal === 'credit') setIsCreditOpen(true);
            }}
          />
        )}
      </Suspense>
    </div>
  );
};

export default function App() {
  return (
    <UniProvider>
      <AppContent />
    </UniProvider>
  );
}
