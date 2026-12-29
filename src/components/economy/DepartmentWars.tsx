import React from 'react';
import { Trophy, Flame, Coins, ShieldCheck, Award, Pin } from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { BadgeType } from '../../types';

const BADGE_CONFIG: Record<BadgeType, { title: string; desc: string; icon: string }> = {
  icebreaker: { title: 'Icebreaker', desc: 'Completed weekly silent classmate match', icon: '❄️' },
  zero_ghosting: { title: 'Zero Ghosting', desc: '100% squad attendance record', icon: '🛡️' },
  hackathon_finalist: { title: 'Hackathon Finalist', desc: 'Verified hackathon squad', icon: '🚀' },
  bingo_master: { title: 'Bingo Master', desc: 'Cleared full 3x3 campus social grid', icon: '🎯' },
  squad_leader: { title: 'Squad Leader', desc: 'Locked and delivered 3 successful squads', icon: '👑' },
};

export const DepartmentWars: React.FC = () => {
  const { departmentRanks, currentUser, togglePinBadge } = useUni();

  return (
    <div className="space-y-6">
      {/* Department Wars Leaderboard */}
      <div className="specular-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-black" />
            <h2 className="font-display font-black text-3xl text-black uppercase">Department Wars Leaderboard</h2>
          </div>
          <span className="text-[11px] bg-[#ffd400] border border-black px-2 py-0.5 rounded text-black uppercase font-mono-code font-black">
            Live Tally
          </span>
        </div>

        <p className="text-xs text-slate-700 font-semibold leading-relaxed">
          Friendly campus competition between CSE, ECE, MECH, and AI&amp;DS. Every verified squad completed, classmate icebreaker unlocked, and bingo scan awards points to your department!
        </p>

        <div className="mt-4 space-y-2">
          {departmentRanks.map((rank, index) => {
            const isUserDept = currentUser.dept === rank.dept;
            return (
              <div
                key={rank.dept}
                className={`p-3.5 rounded-xl border-2 border-black flex items-center justify-between transition-all ${
                  isUserDept 
                    ? 'bg-[#9eff00] shadow-[3px_3px_0_#000]' 
                    : 'bg-[#f4f4f0]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-7 h-7 rounded-lg border-2 border-black flex items-center justify-center font-anime font-black text-sm ${
                    index === 0 ? 'bg-[#ffd400] text-black' :
                    index === 1 ? 'bg-white text-black' :
                    index === 2 ? 'bg-[#ff66a3] text-black' :
                    'bg-slate-200 text-black'
                  }`}>
                    #{index + 1}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-anime font-black text-sm text-black">{rank.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-black text-black font-mono-code font-bold">
                        {rank.dept}
                      </span>
                      {isUserDept && (
                        <span className="text-[10px] text-black font-black bg-white px-1.5 rounded border border-black">
                          Your Dept
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-700 font-semibold flex items-center gap-3 mt-0.5">
                      <span>{rank.total_students} Students</span>
                      <span>•</span>
                      <span className="flex items-center gap-0.5 text-orange-700 font-bold">
                        <Flame className="w-3 h-3 fill-orange-500" /> {rank.streak_aggregate} Streaks
                      </span>
                      <span>•</span>
                      <span className="text-emerald-800 font-bold">{rank.avg_reliability}% Avg Rel.</span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-anime font-black text-sm text-black flex items-center gap-1 justify-end">
                    <Coins className="w-3.5 h-3.5 text-amber-600" />
                    {rank.total_coins.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-700 font-bold">Dept Points</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Earned BadgeCoins Trophy Case */}
      <div className="specular-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-black" />
            <h3 className="font-display font-black text-2xl text-black uppercase">BadgeCoins Trophy Case</h3>
          </div>
          <span className="text-xs text-slate-700 font-bold">Click to Pin / Unpin (Max 3)</span>
        </div>

        <p className="text-xs text-slate-700 font-semibold leading-relaxed">
          Badges cannot be bought with Coins. They are earned strictly through real-world verified actions and pinned to your profile header as instant social proof.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          {(Object.keys(BADGE_CONFIG) as BadgeType[]).map((badgeKey) => {
            const config = BADGE_CONFIG[badgeKey];
            const isPinned = currentUser.pinned_badges?.includes(badgeKey);

            return (
              <div
                key={badgeKey}
                onClick={() => togglePinBadge(badgeKey)}
                className={`p-3 rounded-xl border-2 border-black flex items-center justify-between transition-all cursor-pointer select-none ${
                  isPinned 
                    ? 'bg-[#ffd400] shadow-[3px_3px_0_#000]' 
                    : 'bg-[#f4f4f0] hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="text-2xl p-2 rounded-xl bg-white border-2 border-black">
                    {config.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-anime font-black text-xs text-black">{config.title}</span>
                      {isPinned ? (
                        <span className="text-[10px] text-black font-black flex items-center gap-0.5 bg-white px-1.5 rounded border border-black">
                          <Pin className="w-3 h-3 fill-black" /> Pinned
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-600 font-semibold">Tap to Pin</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-700 font-semibold mt-0.5">{config.desc}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
