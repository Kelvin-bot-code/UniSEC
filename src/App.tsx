import React, { useEffect, useState, lazy, Suspense } from 'react';
import { UniProvider } from './context/UniContext';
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  return (
    <div className="min-h-screen relative text-[#0B0F17] flex flex-col font-sans">
      {/* Editorial Typography Collage Wallpaper */}
      <PosterBackground />

      {/* Top Navbar */}
      <div className="relative z-40">
        <Navbar
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenVouch={() => setIsVouchOpen(true)}
          onOpenLedger={() => setIsLedgerOpen(true)}
          onOpenQR={() => setIsQROpen(true)}
          onOpenDatabase={() => setIsDatabaseOpen(true)}
          onOpenCredit={() => setIsCreditOpen(true)}
          onOpenAdmin={() => setIsAdminOpen(true)}
          onOpenCommand={() => setIsCommandOpen(true)}
        />
      </div>

      {/* Main Container */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-5 mb-28 sm:mb-32">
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

      {/* Lazily Mounted Modals */}
      <Suspense fallback={null}>
        {isAuthOpen && <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />}
        {isVouchOpen && <VouchModal isOpen={isVouchOpen} onClose={() => setIsVouchOpen(false)} />}
        {isLedgerOpen && <CoinLedgerModal isOpen={isLedgerOpen} onClose={() => setIsLedgerOpen(false)} />}
        {isQROpen && <QRPassportModal isOpen={isQROpen} onClose={() => setIsQROpen(false)} />}
        {isDatabaseOpen && <DatabaseModal isOpen={isDatabaseOpen} onClose={() => setIsDatabaseOpen(false)} />}
        {isCreditOpen && <CreditLineModal isOpen={isCreditOpen} onClose={() => setIsCreditOpen(false)} />}
        {isAdminOpen && <AdminDashboardModal isOpen={isAdminOpen} onClose={() => setIsAdminOpen(false)} />}
        {isCommandOpen && (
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
