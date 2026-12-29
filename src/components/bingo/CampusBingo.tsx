import React, { useState } from 'react';
import { 
  Sparkles, 
  QrCode, 
  CheckCircle2, 
  Trophy, 
  Flame, 
  Gift, 
  Camera,
  Users,
  UserCheck,
  Stamp,
  Award
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { QRScannerModal } from './QRScannerModal';
import { sounds } from '../../lib/soundEffects';

export const CampusBingo: React.FC = () => {
  const { bingoSquares, campusFriends } = useUni();
  const [activeSquareIndex, setActiveSquareIndex] = useState<number | null>(null);
  const [viewTab, setViewTab] = useState<'bingo' | 'friends'>('bingo');

  const completedCount = bingoSquares.filter(s => s.is_completed).length;
  const progressPercent = Math.round((completedCount / 9) * 100);

  const handleSquareClick = (squareId: number, isDone: boolean) => {
    if (!isDone) {
      sounds.playClick();
      setActiveSquareIndex(squareId);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 pb-4">
      {/* Header Container */}
      <div className="specular-card rounded-2xl p-5 sm:p-6 relative overflow-hidden">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-black" />
            <span className="text-xs font-mono-code font-black text-black uppercase tracking-widest bg-[#ffd400] px-2 py-0.5 rounded border border-black">
              CAMPUS SOCIAL PUNCH-CARD
            </span>
          </div>
          <span className="text-xs font-mono-code font-black text-black bg-[#9eff00] border-2 border-black px-2.5 py-0.5 rounded-full">
            {completedCount} / 9 STAMPED
          </span>
        </div>

        <h1 className="font-display font-black text-4xl sm:text-5xl text-black uppercase tracking-wide">
          Real-World Campus Social Grid
        </h1>
        <p className="text-xs sm:text-[13px] text-slate-700 font-semibold mt-1 leading-relaxed">
          Walk up to silent classmates in the canteen, labs, or library. Scan their QR Passport to check off squares and reveal identities as Campus Friends!
        </p>

        {/* Tab switch: Bingo vs Friends */}
        <div className="grid grid-cols-2 p-1 bg-[#f4f4f0] border-2 border-black rounded-xl mt-4 text-xs font-black gap-1">
          <button
            onClick={() => {
              sounds.playClick();
              setViewTab('bingo');
            }}
            className={`py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 font-mono-code ${
              viewTab === 'bingo' ? 'bg-black text-white' : 'text-slate-700 hover:text-black'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            3×3 Bingo Grid
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setViewTab('friends');
            }}
            className={`py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 font-mono-code ${
              viewTab === 'friends' ? 'bg-black text-white' : 'text-slate-700 hover:text-black'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Campus Friends ({campusFriends.length})
          </button>
        </div>

        {/* Progress Bar */}
        {viewTab === 'bingo' && (
          <div className="mt-4">
            <div className="w-full h-3 bg-[#f4f4f0] rounded-full overflow-hidden border-2 border-black p-[1px]">
              <div 
                className="h-full bg-[#4ade80] rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-1.5 text-[11px] font-mono-code font-bold text-slate-700">
              <span>+50 🪙 per stamp</span>
              <span className="text-emerald-800 font-black">+250 🪙 on 3-in-a-row!</span>
            </div>
          </div>
        )}
      </div>

      {viewTab === 'bingo' ? (
        <>
          {/* 3x3 Bingo Grid */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 bg-white p-3 sm:p-4 rounded-2xl border-[3px] border-black shadow-[6px_6px_0_#000] relative">
            {bingoSquares.map((square) => {
              const isDone = square.is_completed;

              return (
                <div
                  key={square.id}
                  onClick={() => handleSquareClick(square.id, isDone)}
                  className={`aspect-square p-2.5 sm:p-3 rounded-xl border-2 border-black flex flex-col justify-between transition-all select-none relative overflow-hidden group ${
                    isDone 
                      ? 'bg-[#9eff00] text-black shadow-[2px_2px_0_#000]' 
                      : 'bg-[#fcfbf6] text-black hover:bg-[#ffd400] hover:-translate-x-0.5 hover:-translate-y-0.5 shadow-[3px_3px_0_#000] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono-code text-slate-700 font-black">#{square.id + 1}</span>
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-black fill-[#4ade80]" />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-white border border-black flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Camera className="w-3 h-3 text-black" />
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] sm:text-xs font-anime font-bold leading-tight line-clamp-3 my-1 text-black">
                    {square.prompt}
                  </div>

                  <div className="text-[9px] font-mono-code text-right truncate">
                    {isDone ? (
                      <div className="stamp-effect font-black text-black uppercase tracking-tighter bg-white border-2 border-black px-1.5 py-0.5 rounded-xs rotate-[-8deg] inline-block">
                        STAMPED ✓
                      </div>
                    ) : (
                      <span className="text-indigo-800 font-black group-hover:underline">
                        Tap to Scan →
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Explainer / Action */}
          <div className="p-4 specular-card rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-[#ffd400] border-2 border-black text-black">
                <Gift className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-black">Need a classmate to scan you?</div>
                <div className="text-[11px] text-slate-700 font-mono-code font-semibold">Open your PVC QR Passport from top bar!</div>
              </div>
            </div>
            <img
              src="/ui/ButtonPrefab_claim.png"
              alt="Claim Stamp Reward"
              className="h-8 w-auto object-contain hidden sm:block select-none pointer-events-none"
            />
          </div>
        </>
      ) : (
        /* Campus Friends Directory (Rolodex / Dossier) */
        <div className="specular-card rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono-code font-black text-black uppercase">
              CAMPUS ROLODEX DOSSIER ({campusFriends.length})
            </span>
            <span className="text-[10px] text-black bg-[#9eff00] border border-black px-2 py-0.5 rounded font-mono-code font-black">
              100% VERIFIED PEERS
            </span>
          </div>
          <p className="text-xs text-slate-700 font-semibold leading-relaxed">
            Classmates whose physical or locked identities have unmasked to you in person:
          </p>

          <div className="space-y-2 mt-2">
            {campusFriends.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-600 font-mono-code font-bold bg-[#f4f4f0] border-2 border-black rounded-xl">
                No friends unlocked yet. Walk up to a classmate and scan their QR code!
              </div>
            ) : (
              campusFriends.map(friend => (
                <div key={friend.id} className="p-3.5 bg-[#f4f4f0] border-2 border-black rounded-xl flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-anime font-black text-sm text-black">@{friend.alias}</span>
                      <span className="text-[10px] text-black bg-[#9eff00] border border-black px-2 py-0.2 rounded-full font-mono-code font-black">
                        {friend.cohort}
                      </span>
                    </div>
                    <div className="text-xs text-slate-800 mt-1 flex items-center gap-2 font-mono-code">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="font-black text-black">{friend.legal_name}</span>
                      <span>•</span>
                      <span className="text-slate-700 font-bold">{friend.reg_no}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-black font-mono-code font-black px-2 py-0.5 rounded bg-[#ffd400] border border-black uppercase">
                      {friend.unlockedVia === 'qr_bingo' ? 'QR Stamp' : friend.unlockedVia === 'squad_lock' ? 'Locked Squad' : 'Mutual DM'}
                    </span>
                    <div className="text-[10px] text-slate-600 mt-1 font-mono-code font-bold">{friend.unlocked_at}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* QR Scanner Modal */}
      {activeSquareIndex !== null && (
        <QRScannerModal
          isOpen={true}
          onClose={() => setActiveSquareIndex(null)}
          targetSquareIndex={activeSquareIndex}
        />
      )}
    </div>
  );
};
