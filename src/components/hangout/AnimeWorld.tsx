import React, { useState, lazy, Suspense } from 'react';
import {
  Gamepad2,
  Coins,
  Share2,
  ShieldCheck,
  Volume2,
  VolumeX,
  Check,
  Trophy,
  Palette,
  Disc,
  FastForward,
  Spade,
  Layers,
  Crown,
  Dices,
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { DepartmentWars } from '../economy/DepartmentWars';
import { TrustScoreCard } from '../economy/TrustScoreCard';
import { NeoWindowCard, NeoWindowAccent } from '../common/NeoWindowCard';
import { sounds } from '../../lib/soundEffects';

const AnimeWorldCanvas = lazy(() =>
  import('./AnimeWorldCanvas').then(m => ({ default: m.AnimeWorldCanvas }))
);
const PlayableGameModal = lazy(() =>
  import('./PlayableGameModal').then(m => ({ default: m.PlayableGameModal }))
);

const RADIO_STATIONS = [
  { freq: '98.4 FM', name: 'Canteen Lo-Fi Chill', desc: 'Chai, Rain & End-Sem Prep' },
  { freq: '104.2 FM', name: 'Library 4th Floor Synth', desc: 'Deep Focus & Assembly Coding' },
  { freq: '88.1 FM', name: 'Campus Radio Gossip', desc: 'Hostel Chatter & Lab Record Tales' },
];

export const AnimeWorld: React.FC = () => {
  const { currentUser, cosmetics, buyAndEquipCosmetic } = useUni();
  const [subView, setSubView] = useState<'3d' | 'wars' | 'trust' | 'wardrobe'>('3d');

  // Room P2P state
  const [roomCode] = useState('UNIS-7X');
  const [isCopied, setIsCopied] = useState(false);

  // Radio state
  const [isRadioPlaying, setIsRadioPlaying] = useState(true);
  const [currentStationIndex, setCurrentStationIndex] = useState(0);

  // Active game modal
  const [activeTable, setActiveTable] = useState<string | null>(null);

  const copyRoomCode = () => {
    sounds.playClick();
    navigator.clipboard?.writeText(roomCode);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const nextStation = () => {
    sounds.playClick();
    setCurrentStationIndex((prev) => (prev + 1) % RADIO_STATIONS.length);
  };

  const currentStation = RADIO_STATIONS[currentStationIndex];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-4">
      {/* Sub-view navigation bar */}
      <div className="flex flex-wrap items-center justify-between specular-card p-2 rounded-2xl gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('3d');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all ${
              subView === '3d' 
                ? 'bg-[#9eff00] text-black border-black shadow-[2px_2px_0_#000]' 
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            2.5D Anime Rooftop
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('wardrobe');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all ${
              subView === 'wardrobe' 
                ? 'bg-[#ff66a3] text-black border-black shadow-[2px_2px_0_#000]' 
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <Palette className="w-4 h-4" />
            Cosmetics Shop
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('wars');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all ${
              subView === 'wars' 
                ? 'bg-[#ffd400] text-black border-black shadow-[2px_2px_0_#000]' 
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <Trophy className="w-4 h-4" />
            Department Wars
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('trust');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all ${
              subView === 'trust' 
                ? 'bg-[#4ade80] text-black border-black shadow-[2px_2px_0_#000]' 
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Trust Engine (V2)
          </button>
        </div>

        {/* P2P Room Code Pill */}
        {subView === '3d' && (
          <button
            onClick={copyRoomCode}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#f4f4f0] hover:bg-[#ffd400] border-2 border-black rounded-xl text-xs font-mono-code font-bold text-black transition-colors"
            title="Click to copy WebRTC P2P Room Code"
          >
            <span className="text-slate-700 text-[10px]">Room:</span>
            <span className="font-black text-black">{roomCode}</span>
            {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {subView === '3d' && (
        <>
          {/* Retro Lo-Fi Cassette Radio Player Bar */}
          <div className="specular-card rounded-2xl p-3 flex flex-wrap items-center justify-between text-xs gap-2">
            <div className="flex items-center gap-3">
              {/* Spinning Cassette Reels */}
              <div className="flex items-center gap-1 p-1.5 bg-[#ffd400] rounded-lg border-2 border-black">
                <Disc className={`w-4 h-4 text-black ${isRadioPlaying ? 'animate-spin' : ''}`} />
                <Disc className={`w-4 h-4 text-black ${isRadioPlaying ? 'animate-spin' : ''}`} />
              </div>

              {/* Station Info */}
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-black bg-[#9eff00] border border-black px-1.5 rounded font-mono-code font-black">{currentStation.freq}</span>
                  <span className="font-black text-black font-anime">{currentStation.name}</span>
                </div>
                <div className="text-[10px] text-slate-700 font-mono-code font-semibold mt-0.5">{currentStation.desc}</div>
              </div>
            </div>

            {/* Equalizer Frequency Bars & Controls */}
            <div className="flex items-center gap-2.5">
              {isRadioPlaying && (
                <div className="hidden sm:flex items-end gap-[3px] h-4">
                  <div className="w-1 bg-black animate-pulse h-3" />
                  <div className="w-1 bg-[#ff66a3] animate-pulse h-4 delay-75" />
                  <div className="w-1 bg-[#4ade80] animate-pulse h-2 delay-150" />
                  <div className="w-1 bg-[#1ac2ff] animate-pulse h-3.5 delay-100" />
                </div>
              )}

              <button
                onClick={nextStation}
                className="p-1.5 px-2.5 rounded-lg bg-[#f4f4f0] hover:bg-[#ffd400] border-2 border-black text-black flex items-center gap-1 text-[11px] font-mono-code font-bold"
                title="Next Campus Radio Station"
              >
                <FastForward className="w-3 h-3" />
                <span>Next Station</span>
              </button>

              <button
                onClick={() => {
                  sounds.playClick();
                  setIsRadioPlaying(!isRadioPlaying);
                }}
                className="p-1.5 rounded-lg bg-[#f4f4f0] hover:bg-[#9eff00] border-2 border-black text-black"
              >
                {isRadioPlaying ? <Volume2 className="w-4 h-4 text-black" /> : <VolumeX className="w-4 h-4 text-rose-600" />}
              </button>
            </div>
          </div>

          {/* Three.js 2.5D Cel-Shaded Scene Canvas */}
          <Suspense fallback={<div className="h-[360px] rounded-2xl bg-white border-2 border-black flex items-center justify-center text-xs text-black font-mono-code font-bold">Loading 3D Rooftop Engine...</div>}>
            <AnimeWorldCanvas
              onSelectTable={(table) => {
                sounds.playClick();
                setActiveTable(table);
              }}
              userAlias={currentUser.alias}
              avatarColor={currentUser.avatar_color}
              jacketColor={currentUser.equipped_jacket}
              hairColor={currentUser.equipped_hair}
            />
          </Suspense>

          {/* 4 Interactive Arcade Tables */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="font-display font-black text-2xl sm:text-3xl text-black uppercase tracking-wide">
                Rooftop Game Tables
              </div>
              <span className="text-[11px] font-mono-code font-black text-black bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] px-2.5 py-0.5 rounded-full">
                Chill or Coin Stakes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  {
                    title: 'Bluff Bar',
                    desc: 'Lay cards face-down, bluff ranks, or catch rivals lying.',
                    players: '2–4P',
                    accent: 'pink' as NeoWindowAccent,
                    icon: Spade,
                  },
                  {
                    title: 'Campus UNO',
                    desc: 'Match colors & drops; play Attendance Skip & Draw 4.',
                    players: '2–6P',
                    accent: 'sky' as NeoWindowAccent,
                    icon: Layers,
                  },
                  {
                    title: 'Coup / Mafia',
                    desc: 'Protect 2 influence hearts & bluff Dean or Pro-VC.',
                    players: '4–8P',
                    accent: 'yellow' as NeoWindowAccent,
                    icon: Crown,
                  },
                  {
                    title: 'Quick Dice Duel',
                    desc: 'Best-of-3 double dice showdown for instant pots.',
                    players: '2–12P',
                    accent: 'lime' as NeoWindowAccent,
                    icon: Dices,
                  },
                ] as const
              ).map((table) => {
                const Icon = table.icon;
                return (
                  <NeoWindowCard
                    key={table.title}
                    windowTitle={table.title.toUpperCase()}
                    windowTag={table.players}
                    accent={table.accent}
                    actionLabel="Sit & Play →"
                    onAction={() => {
                      sounds.playClick();
                      setActiveTable(table.title);
                    }}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-black" />
                      </div>
                      <p className="text-xs font-bold text-black/90 leading-snug">
                        {table.desc}
                      </p>
                    </div>
                  </NeoWindowCard>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Cosmetics & Avatar Wardrobe Shop */}
      {subView === 'wardrobe' && (
        <div className="specular-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-black" />
              <h2 className="font-display font-black text-3xl text-black uppercase">Avatar Cosmetics Store</h2>
            </div>
            <div className="font-anime font-black text-sm text-black bg-[#ffd400] border-2 border-black px-3 py-1 rounded-full flex items-center gap-1 font-mono-code">
              <Coins className="w-4 h-4 text-black" />
              {currentUser.coin_balance} Coins
            </div>
          </div>
          <p className="text-xs text-slate-700 font-semibold leading-relaxed">
            Spend earned Coins on custom anime hairstyles, cyber jackets, and toon aura shades. Equipped items appear immediately on your 3D avatar in Zone 0!
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {cosmetics.map(item => {
              const isEquipped = 
                (item.type === 'color' && currentUser.avatar_color === item.value) ||
                (item.type === 'jacket' && currentUser.equipped_jacket === item.value) ||
                (item.type === 'hair' && currentUser.equipped_hair === item.value);

              return (
                <div key={item.id} className="p-3.5 bg-[#f4f4f0] border-2 border-black rounded-xl flex items-center justify-between">
                  <div>
                    <div className="font-anime font-black text-xs text-black">{item.name}</div>
                    <div className="text-[10px] text-slate-700 font-semibold mt-0.5">{item.preview}</div>
                    <div className="text-xs font-black text-black mt-1 font-mono-code">
                      {item.price === 0 ? 'Free Starter' : `${item.price} 🪙`}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      sounds.playCoin();
                      buyAndEquipCosmetic(item);
                    }}
                    disabled={isEquipped}
                    className={`px-3 py-1.5 rounded-lg text-xs font-anime font-black border-2 border-black transition-all ${
                      isEquipped 
                        ? 'bg-[#9eff00] text-black' 
                        : item.isUnlocked 
                          ? 'bg-[#1ac2ff] text-black hover:bg-[#4ade80] shadow-[2px_2px_0_#000]' 
                          : 'bg-[#ffd400] text-black hover:bg-[#ff66a3] shadow-[2px_2px_0_#000]'
                    }`}
                  >
                    {isEquipped ? 'Equipped' : item.isUnlocked ? 'Equip' : 'Unlock'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subView === 'wars' && <DepartmentWars />}
      {subView === 'trust' && <TrustScoreCard />}

      {/* Interactive Playable Game Modal */}
      {activeTable && (
        <Suspense fallback={null}>
          <PlayableGameModal
            tableName={activeTable}
            onClose={() => setActiveTable(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
