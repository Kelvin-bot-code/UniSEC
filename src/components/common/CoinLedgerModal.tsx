import React from 'react';
import { X, Coins, ArrowUpRight, ArrowDownLeft, ShieldCheck, History } from 'lucide-react';
import { useUni } from '../../context/UniContext';

interface CoinLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CoinLedgerModal: React.FC<CoinLedgerModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, coinHistory } = useUni();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-md overflow-hidden shadow-[10px_10px_0_#000] text-black">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#ffd400]">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-black" />
            <h2 className="font-display font-black text-2xl text-black uppercase tracking-wide">Atomic Coins Ledger</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 bg-[#fcfbf6]">
          {/* Balance Card */}
          <div className="bg-[#9eff00] border-[3px] border-black shadow-[4px_4px_0_#000] rounded-xl p-4 text-center">
            <div className="text-xs text-black font-black uppercase tracking-wider">Closed-Loop Balance</div>
            <div className="font-display font-black text-4xl text-black mt-1 flex items-center justify-center gap-2">
              <Coins className="w-7 h-7 text-black" />
              {currentUser.coin_balance}
            </div>
            <div className="text-[11px] text-slate-900 font-semibold mt-1">
              Spent on 2.5D cosmetics, thread boosts &amp; game table stakes. No cash-out.
            </div>
          </div>

          {/* Transactions List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-black flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-black" />
                Ledger History
              </span>
              <span className="text-[10px] font-black text-emerald-800 bg-[#dcfce7] border border-black px-2 py-0.5 rounded flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                PostgreSQL Row-Locked
              </span>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {coinHistory.map((tx) => {
                const isPositive = tx.delta > 0;
                return (
                  <div key={tx.id} className="flex items-center justify-between p-2.5 bg-white border-2 border-black rounded-lg text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-1.5 rounded-md border border-black ${isPositive ? 'bg-[#9eff00] text-black' : 'bg-[#ff66a3] text-black'}`}>
                        {isPositive ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="font-bold text-black">{tx.description}</div>
                        <div className="text-[10px] text-slate-600 font-semibold">{tx.created_at}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`font-anime font-black ${isPositive ? 'text-emerald-800' : 'text-rose-700'}`}>
                        {isPositive ? `+${tx.delta}` : tx.delta}
                      </span>
                      <div className="text-[10px] text-slate-700 font-bold">Bal: {tx.balance_after}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
