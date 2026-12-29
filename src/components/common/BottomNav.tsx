import React from 'react';
import { Layers, MessageSquareDashed, QrCode, Gamepad2, Trophy, Cpu } from 'lucide-react';
import { sounds } from '../../lib/soundEffects';

export type MainTab = 'communities' | 'matcher' | 'arena' | 'projects' | 'bingo' | 'hangout';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  const tabs = [
    {
      id: 'communities' as MainTab,
      label: 'Mindsets & Squads',
      shortLabel: 'Squads',
      icon: Layers,
      badge: 'BUILD',
    },
    {
      id: 'matcher' as MainTab,
      label: 'Classmate Match',
      shortLabel: 'Match',
      icon: MessageSquareDashed,
      badge: '100 🪙',
    },
    {
      id: 'arena' as MainTab,
      label: 'Competitive Arena',
      shortLabel: 'Arena',
      icon: Trophy,
      badge: 'BOUNTY',
    },
    {
      id: 'projects' as MainTab,
      label: 'Projects',
      shortLabel: 'Projects',
      icon: Cpu,
      badge: '3D',
    },
    {
      id: 'bingo' as MainTab,
      label: 'Campus Bingo',
      shortLabel: 'Bingo',
      icon: QrCode,
      badge: 'STAMP',
    },
    {
      id: 'hangout' as MainTab,
      label: '2.5D Hangout',
      shortLabel: 'Hangout',
      icon: Gamepad2,
      badge: 'P2P',
    },
  ];

  return (
    <nav className="fixed bottom-3 inset-x-0 z-40 px-3 pointer-events-none safe-area-pb">
      <div className="max-w-2xl mx-auto bg-white border-[3px] border-black rounded-2xl p-1.5 shadow-[6px_6px_0_#000000] flex items-center justify-around pointer-events-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => {
                sounds.playClick();
                onSelectTab(tab.id);
              }}
              className={`relative flex flex-col items-center justify-center py-2 px-2 sm:px-3.5 rounded-xl transition-all duration-150 select-none ${
                isActive 
                  ? 'bg-[#9eff00] text-black font-black border-2 border-black shadow-[2px_2px_0_#000]' 
                  : 'text-slate-700 hover:text-black hover:bg-[#f4f4f0] border-2 border-transparent'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform duration-150 ${isActive ? 'scale-110 text-black' : ''}`} />
                {tab.badge && (
                  <span className={`absolute -top-2 -right-3 text-[8px] font-mono-code px-1 py-0.2 rounded border border-black font-black ${
                    isActive 
                      ? 'bg-[#ff66a3] text-black' 
                      : 'bg-[#ffd400] text-black'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] sm:text-[11px] mt-1 font-anime font-bold tracking-tight">
                <span className="sm:inline hidden">{tab.label}</span>
                <span className="sm:hidden inline">{tab.shortLabel}</span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
