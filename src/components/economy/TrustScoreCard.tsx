import React, { useState } from 'react';
import { ShieldCheck, CreditCard } from 'lucide-react';
import { useUni } from '../../context/UniContext';

export const TrustScoreCard: React.FC = () => {
  const { currentUser, isAuthenticated } = useUni();
  const [splitAmount, setSplitAmount] = useState(3000);
  const [teamSize, setTeamSize] = useState(4);

  // Compute behavioral trust score (0 - 1000) directly from live user record
  const tenureSignal = currentUser.is_verified ? 250 : 0;
  const reliabilitySignal = Math.round(((currentUser.reliability_score || 0) / 100) * 350);
  const streakSignal = Math.min(200, (currentUser.weekly_streak || 0) * 40);
  const vouchDepthSignal = Math.min(200, (currentUser.vouch_tokens_available || 0) * 50);
  const totalTrustScore = isAuthenticated
    ? tenureSignal + reliabilitySignal + streakSignal + vouchDepthSignal
    : 0;

  const creditLimit = currentUser.credit_limit || 0;
  const perPersonSplit = Math.round(splitAmount / teamSize);

  return (
    <div className="space-y-6">
      {/* Trust Score Header Card */}
      <div className="specular-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-black" />
            <h2 className="font-display font-black text-3xl text-black uppercase">Silent Behavioral Trust Engine</h2>
          </div>
          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-[#9eff00] text-black border border-black">
            Live Trust Score
          </span>
        </div>

        <p className="text-xs text-slate-700 font-semibold leading-relaxed">
          UniSEC computes your campus reputation score from verified Saveetha enrollment, squad attendance reliability, active streaks, and peer vouches.
        </p>

        {/* 4 Signals Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <div className="p-3 bg-[#f4f4f0] border-2 border-black rounded-xl">
            <div className="text-[10px] text-slate-700 uppercase font-bold">1. Verified Identity</div>
            <div className="font-anime font-black text-lg text-black mt-0.5">{tenureSignal} / 250</div>
            <div className="text-[10px] text-emerald-800 font-bold">
              {currentUser.is_verified ? 'SEC Authenticated' : 'Unverified'}
            </div>
          </div>

          <div className="p-3 bg-[#f4f4f0] border-2 border-black rounded-xl">
            <div className="text-[10px] text-slate-700 uppercase font-bold">2. Squad Reliability</div>
            <div className="font-anime font-black text-lg text-black mt-0.5">{reliabilitySignal} / 350</div>
            <div className="text-[10px] text-emerald-800 font-bold">{currentUser.reliability_score}% Zero-Ghost</div>
          </div>

          <div className="p-3 bg-[#f4f4f0] border-2 border-black rounded-xl">
            <div className="text-[10px] text-slate-700 uppercase font-bold">3. Weekly Streak</div>
            <div className="font-anime font-black text-lg text-black mt-0.5">{streakSignal} / 200</div>
            <div className="text-[10px] text-orange-700 font-bold">{currentUser.weekly_streak} Consecutive Wks</div>
          </div>

          <div className="p-3 bg-[#f4f4f0] border-2 border-black rounded-xl">
            <div className="text-[10px] text-slate-700 uppercase font-bold">4. Vouch Tokens</div>
            <div className="font-anime font-black text-lg text-black mt-0.5">{vouchDepthSignal} / 200</div>
            <div className="text-[10px] text-purple-800 font-bold">{currentUser.vouch_tokens_available} Available</div>
          </div>
        </div>

        {/* Total Aggregate Score Banner */}
        <div className="mt-4 p-4 bg-[#ffd400] border-2 border-black shadow-[4px_4px_0_#000] rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs font-black text-black">Composite Campus Trust Score</div>
            <div className="font-anime font-black text-2xl text-black mt-0.5 flex items-center gap-2">
              <span>{totalTrustScore}</span>
              <span className="text-xs font-bold text-slate-800">/ 1000</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-black text-black">Active Credit Line:</div>
            <div className="font-anime font-black text-xl text-black">🪙{creditLimit.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* Squad Split Calculator */}
      <div className="specular-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-black" />
            <h3 className="font-display font-black text-2xl text-black uppercase">Group Squad Split Calculator</h3>
          </div>
          <span className="text-xs text-slate-700 font-bold">Hackathon &amp; Hardware Bookings</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 bg-[#f4f4f0] p-4 rounded-xl border-2 border-black">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-black text-black mb-1">
                Target Expense (Registration / Hardware)
              </label>
              <div className="flex gap-2">
                {[1500, 3000, 5000].map(amt => (
                  <button
                    key={amt}
                    onClick={() => setSplitAmount(amt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black border-2 border-black transition-all ${
                      splitAmount === amt 
                        ? 'bg-[#9eff00] text-black shadow-[2px_2px_0_#000]' 
                        : 'bg-white text-black'
                    }`}
                  >
                    🪙{amt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-black mb-1">
                Squad Teammates
              </label>
              <div className="flex gap-2">
                {[2, 3, 4, 5].map(num => (
                  <button
                    key={num}
                    onClick={() => setTeamSize(num)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black border-2 border-black transition-all ${
                      teamSize === num 
                        ? 'bg-[#ff66a3] text-black shadow-[2px_2px_0_#000]' 
                        : 'bg-white text-black'
                    }`}
                  >
                    {num} Members
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 bg-[#4ade80] border-2 border-black shadow-[3px_3px_0_#000] rounded-xl flex flex-col justify-center text-center">
            <div className="text-xs font-black text-black">Per-Teammate Split:</div>
            <div className="font-anime font-black text-2xl text-black mt-1">
              🪙{perPersonSplit} <span className="text-xs font-bold text-slate-800">/ person</span>
            </div>
            <div className="text-[11px] font-bold text-black/80 mt-2">
              0% Interest • Backed by Student Credit Lines
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
