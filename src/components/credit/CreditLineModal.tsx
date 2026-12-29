import React, { useState } from 'react';
import { 
  CreditCard, 
  X, 
  ShieldCheck, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Clock, 
  Sparkles, 
  AlertCircle, 
  CheckCircle2, 
  HelpCircle,
  TrendingUp,
  FileText,
  Cpu,
  BookOpen,
  Coffee,
  Coins
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';

interface CreditLineModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COMMON_PURPOSES = [
  { label: 'Lab Manual & Thesis Record Printing', defaultAmount: 150, icon: FileText },
  { label: 'Hackathon Hardware Sensor / ESP32 Escrow', defaultAmount: 500, icon: Cpu },
  { label: 'Textbook & Lab Coat Semester Rental', defaultAmount: 350, icon: BookOpen },
  { label: 'Canteen Emergency Mid-Exam Sprint', defaultAmount: 100, icon: Coffee },
];

export const CreditLineModal: React.FC<CreditLineModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, creditTransactions, drawCreditLine, repayCreditLine, recalculateMeritCredit } = useUni();
  
  const [activeTab, setActiveTab] = useState<'overview' | 'draw' | 'repay'>('overview');
  const [amount, setAmount] = useState<number>(200);
  const [purpose, setPurpose] = useState(COMMON_PURPOSES[0].label);
  const [dueDays, setDueDays] = useState(14);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);

  if (!isOpen) return null;

  const creditLimit = currentUser.credit_limit || 1000;
  const creditUsed = currentUser.credit_used || 0;
  const creditAvailable = Math.max(0, creditLimit - creditUsed);
  const userTransactions = creditTransactions.filter(t => t.user_id === currentUser.id);

  const handleDraw = (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playClick();
    setStatusMessage(null);

    if (amount <= 0 || amount > creditAvailable) {
      setStatusMessage({ type: 'error', text: `Amount must be between 🪙1 and your available limit of 🪙${creditAvailable}.` });
      return;
    }

    const res = drawCreditLine(amount, purpose, dueDays);
    if (res.success) {
      setStatusMessage({ type: 'success', text: res.message });
      setActiveTab('overview');
    } else {
      setStatusMessage({ type: 'error', text: res.message });
    }
  };

  const handleRepay = (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playCoin();
    setStatusMessage(null);

    if (creditUsed <= 0) {
      setStatusMessage({ type: 'error', text: 'No outstanding credit debt to repay.' });
      return;
    }

    const res = repayCreditLine(creditUsed);
    if (res.success) {
      setStatusMessage({ type: 'success', text: res.message });
      setActiveTab('overview');
    } else {
      setStatusMessage({ type: 'error', text: res.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white border-[3px] border-black rounded-2xl overflow-hidden shadow-[10px_10px_0_#000] flex flex-col text-black max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-[3px] border-black flex items-center justify-between bg-[#dcfce7]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#4ade80] border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center text-black">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-2xl sm:text-3xl text-black uppercase tracking-wide">
                  Campus Trust Credit Line
                </h2>
                <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-black text-[#9eff00]">
                  0% INTEREST
                </span>
              </div>
              <p className="text-[11px] text-slate-800 font-mono-code font-bold">
                Backed by your {currentUser.reliability_score}% Reliability Score &amp; Verified Cohort
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Message Notification */}
        {statusMessage && (
          <div className={`p-3 text-xs font-mono-code font-bold flex items-center gap-2 border-b-2 border-black ${
            statusMessage.type === 'success' 
              ? 'bg-[#9eff00] text-black' 
              : 'bg-[#ffe4e6] text-black'
          }`}>
            {statusMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Nav Tabs */}
        <div className="grid grid-cols-3 p-1.5 bg-[#f4f4f0] border-b-[3px] border-black text-xs font-mono-code font-black gap-1.5">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-2 rounded-lg transition-all text-center border-2 border-black ${
              activeTab === 'overview' ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#ffd400]'
            }`}
          >
            Overview &amp; Card
          </button>
          <button
            onClick={() => setActiveTab('draw')}
            className={`py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1 border-2 border-black ${
              activeTab === 'draw' ? 'bg-[#4ade80] text-black shadow-[2px_2px_0_#000]' : 'bg-white text-black hover:bg-[#9eff00]'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            Draw Funds
          </button>
          <button
            onClick={() => setActiveTab('repay')}
            className={`py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1 border-2 border-black ${
              activeTab === 'repay' ? 'bg-[#ff66a3] text-black shadow-[2px_2px_0_#000]' : 'bg-white text-black hover:bg-[#1ac2ff]'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            Repay Debt
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 bg-[#fcfbf6]">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* PVC Hologram Credit Card Graphic */}
              <div className="relative p-5 rounded-2xl bg-[#9eff00] border-[3px] border-black shadow-[5px_5px_0_#000] overflow-hidden text-black">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-mono-code tracking-widest text-black font-black uppercase bg-white px-2 py-0.5 rounded border border-black">
                    SEC CAMPUS TRUST CREDIT
                  </div>
                  <div className="text-xs font-anime font-black text-black">
                    @{currentUser.alias}
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <div className="text-[10px] font-mono-code font-bold text-slate-800">AVAILABLE CREDIT</div>
                    <div className="font-display font-black text-4xl sm:text-5xl text-black">
                      🪙{creditAvailable.toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-mono-code font-bold text-slate-800">TOTAL LIMIT</div>
                    <div className="font-mono-code font-black text-sm text-black">
                      🪙{creditLimit.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-[10px] font-mono-code font-bold text-black mb-1">
                    <span>Used: 🪙{creditUsed}</span>
                    <span className="font-black">
                      {Math.round((creditAvailable / creditLimit) * 100)}% Available
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border-2 border-black">
                    <div 
                      className="h-full bg-black rounded-full transition-all"
                      style={{ width: `${(creditAvailable / creditLimit) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t-2 border-black/15 flex items-center justify-between text-[10px] font-mono-code font-bold text-black">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-black" />
                    Status: {currentUser.credit_status === 'good_standing' ? 'Good Standing' : 'Active Drawdown'}
                  </span>
                  <span>ID: {currentUser.reg_no.slice(0, 6)}••••</span>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setActiveTab('draw')}
                  disabled={creditAvailable <= 0}
                  className="p-3 bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] rounded-xl text-left transition-all disabled:opacity-50 cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4 text-black mb-1" />
                  <div className="font-anime font-black text-xs text-black">Instant Drawdown</div>
                  <div className="text-[10px] text-slate-900 font-mono-code font-semibold">For emergency supplies/print</div>
                </button>

                <button
                  onClick={() => setActiveTab('repay')}
                  disabled={creditUsed <= 0}
                  className="p-3 bg-[#bae6fd] hover:bg-[#ff66a3] border-2 border-black shadow-[3px_3px_0_#000] rounded-xl text-left transition-all disabled:opacity-50 cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4 text-black mb-1" />
                  <div className="font-anime font-black text-xs text-black">Repay Credit (🪙{creditUsed})</div>
                  <div className="text-[10px] text-slate-900 font-mono-code font-semibold">+1.5% Reliability &amp; +50 🪙</div>
                </button>
              </div>

              {/* Merit Tier Evaluation CTA */}
              <button
                onClick={async () => {
                  sounds.playClick();
                  setIsRecalculating(true);
                  setStatusMessage(null);
                  const res = await recalculateMeritCredit();
                  setIsRecalculating(false);
                  setStatusMessage({
                    type: res.success ? 'success' : 'error',
                    text: res.message,
                  });
                }}
                disabled={isRecalculating}
                className="w-full p-2.5 rounded-xl bg-[#ffd400] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-black font-mono-code text-xs flex items-center justify-between transition-all disabled:opacity-60 cursor-pointer"
              >
                <span className="flex items-center gap-2 font-black">
                  <Sparkles className="w-3.5 h-3.5 text-black" />
                  {isRecalculating ? 'Evaluating Trust & Vouch Ledger...' : 'Recalculate Merit Credit Tier'}
                </span>
                <span className="text-[10px] font-black bg-black text-white px-2 py-0.5 rounded">Up to 🪙2,500</span>
              </button>

              {/* Recent Transactions List */}
              <div className="space-y-2">
                <div className="text-xs font-mono-code font-black text-black flex items-center justify-between">
                  <span>Credit Ledger History</span>
                  <span className="text-[10px] text-slate-700">{userTransactions.length} events</span>
                </div>

                {userTransactions.length === 0 ? (
                  <div className="p-4 bg-[#f4f4f0] border-2 border-black rounded-xl text-center text-xs text-slate-700 font-mono-code font-semibold">
                    No credit drawdowns recorded. Use this credit line when you need emergency project supplies!
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {userTransactions.map(tx => (
                      <div key={tx.id} className="p-2.5 bg-white border-2 border-black rounded-xl flex items-center justify-between text-xs font-mono-code">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-7 h-7 rounded-lg border border-black flex items-center justify-center ${
                            tx.type === 'drawdown' ? 'bg-[#ffd400] text-black' : 'bg-[#9eff00] text-black'
                          }`}>
                            {tx.type === 'drawdown' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                          </div>
                          <div>
                            <div className="font-black text-black text-[11px]">{tx.purpose}</div>
                            <div className="text-[9px] text-slate-600 font-bold">{tx.created_at}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-black text-black">
                            {tx.type === 'drawdown' ? `+🪙${tx.amount}` : `-🪙${tx.amount}`}
                          </div>
                          <div className="text-[9px] text-slate-700 uppercase font-bold">{tx.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: DRAW FUNDS */}
          {activeTab === 'draw' && (
            <form onSubmit={handleDraw} className="space-y-4">
              <div className="p-3 bg-[#dcfce7] border-2 border-black rounded-xl text-xs text-black font-mono-code font-semibold">
                Available to draw immediately: <strong className="font-black">🪙{creditAvailable}</strong>. No interest, 100% peer-community backed.
              </div>

              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Amount to Draw (🪙 Credits)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={50}
                    max={creditAvailable}
                    step={50}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="flex-1 bg-white border-2 border-black rounded-xl px-3 py-2 text-black font-mono-code font-black text-sm focus:outline-none"
                    required
                  />
                  <div className="flex gap-1">
                    {[100, 250, 500].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setAmount(Math.min(val, creditAvailable))}
                        className="px-2.5 py-1 bg-[#f4f4f0] hover:bg-[#ffd400] rounded-lg text-xs font-mono-code font-black border-2 border-black text-black"
                      >
                        🪙{val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Purpose / Expense Category
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                  {COMMON_PURPOSES.map(p => {
                    const Icon = p.icon;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setPurpose(p.label);
                          setAmount(Math.min(p.defaultAmount, creditAvailable));
                        }}
                        className={`p-2.5 rounded-xl border-2 border-black text-left flex items-start gap-2 transition-all ${
                          purpose === p.label 
                            ? 'bg-[#9eff00] text-black shadow-[2px_2px_0_#000]' 
                            : 'bg-white text-black hover:bg-[#f4f4f0]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-black shrink-0 mt-0.5" />
                        <span className="text-[11px] font-mono-code font-bold leading-tight">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  placeholder="Or enter custom campus purpose..."
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-semibold text-black focus:outline-none font-mono-code"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-mono-code font-black text-black block mb-1">
                  Repayment Horizon
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[7, 14, 28].map(days => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setDueDays(days)}
                      className={`py-2 rounded-xl border-2 border-black text-center font-mono-code text-xs transition-all ${
                        dueDays === days 
                          ? 'bg-[#ffd400] text-black font-black shadow-[2px_2px_0_#000]' 
                          : 'bg-white text-black hover:bg-[#f4f4f0] font-bold'
                      }`}
                    >
                      {days} Days ({days / 7}w)
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={creditAvailable <= 0}
                className="unisec-neo-window-btn w-full justify-center disabled:opacity-50"
              >
                <ArrowDownLeft className="w-4 h-4" />
                <span>Confirm 🪙{amount} Drawdown</span>
              </button>
            </form>
          )}

          {/* TAB 3: REPAY DEBT */}
          {activeTab === 'repay' && (
            <form onSubmit={handleRepay} className="space-y-4">
              <div className="p-4 bg-[#ffd400] border-2 border-black rounded-xl text-center space-y-2">
                <div className="text-xs font-mono-code font-black text-black">CURRENT OUTSTANDING DEBT</div>
                <div className="font-display font-black text-4xl text-black">
                  🪙{creditUsed}
                </div>
                <p className="text-xs text-black font-mono-code font-semibold leading-relaxed">
                  Repaying restores your full 🪙{creditLimit} credit line and boosts your Reliability Score by <strong className="font-black">+1.5%</strong>!
                </p>
              </div>

              {creditUsed <= 0 ? (
                <div className="p-4 bg-[#dcfce7] border-2 border-black rounded-xl text-center text-xs text-black font-mono-code font-bold flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>You have zero outstanding debt. Your credit standing is pristine!</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-white border-2 border-black rounded-xl text-xs font-mono-code text-black space-y-1 font-bold">
                    <div className="flex justify-between">
                      <span>Repayment Amount:</span>
                      <span className="font-black">🪙{creditUsed}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Reliability Score Reward:</span>
                      <span className="text-emerald-700 font-black">+1.50%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Bonus Coin Grant:</span>
                      <span className="font-black">+50 Coins 🪙</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="unisec-neo-window-btn w-full justify-center"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>Clear Debt &amp; Claim +50 Coins</span>
                  </button>
                </div>
              )}
            </form>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t-[3px] border-black bg-[#f4f4f0] flex items-center justify-between text-[11px] text-black font-mono-code font-bold">
          <span className="flex items-center gap-1 text-emerald-800">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified Campus Credit
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white hover:bg-[#ff66a3] text-black border-2 border-black shadow-[2px_2px_0_#000] rounded-lg text-xs font-black transition-all cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
