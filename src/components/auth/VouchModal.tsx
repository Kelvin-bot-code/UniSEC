import React, { useState } from 'react';
import { X, Ticket, ArrowRight } from 'lucide-react';
import { useUni } from '../../context/UniContext';

interface VouchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VouchModal: React.FC<VouchModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, allUsers, vouchForPeer } = useUni();
  const [targetAlias, setTargetAlias] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ isError: boolean; text: string } | null>(null);

  if (!isOpen) return null;

  const unverifiedPeers = allUsers.filter(u => !u.is_verified);

  const handleVouch = (alias: string) => {
    setStatusMessage(null);
    const result = vouchForPeer(alias);
    setStatusMessage({
      isError: !result.success,
      text: result.message,
    });
    if (result.success) {
      setTargetAlias('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-md overflow-hidden shadow-[10px_10px_0_#000] text-black">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#ffd400]">
          <div className="flex items-center gap-2">
            <Ticket className="w-5 h-5 text-black" />
            <h2 className="font-display font-black text-2xl text-black uppercase tracking-wide">
              Peer Vouching
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 bg-[#fcfbf6]">
          <div className="flex items-center justify-between bg-[#f4f4f0] border-2 border-black rounded-xl p-3">
            <span className="text-xs font-bold text-slate-800">Your Available Vouch Tokens:</span>
            <span className="font-anime font-black text-black bg-[#ffd400] border border-black px-2.5 py-0.5 rounded-full text-xs flex items-center gap-1">
              <Ticket className="w-3.5 h-3.5" />
              {currentUser.vouch_tokens_available} Remaining
            </span>
          </div>

          {/* Direct Alias Input */}
          <div>
            <label className="block text-xs font-mono-code font-black text-black mb-1">
              Vouch for Classmate by @alias
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-2.5 text-slate-600 font-black text-sm">@</span>
                <input
                  type="text"
                  placeholder="circuit_samurai"
                  value={targetAlias}
                  onChange={(e) => setTargetAlias(e.target.value)}
                  className="w-full bg-white border-2 border-black rounded-lg pl-7 pr-3 py-2 text-sm font-bold text-black placeholder-slate-500 focus:outline-none lowercase"
                />
              </div>
              <button
                type="button"
                onClick={() => handleVouch(targetAlias)}
                disabled={!targetAlias.trim() || currentUser.vouch_tokens_available <= 0}
                className="px-4 py-2 bg-[#4ade80] hover:bg-[#1ac2ff] disabled:opacity-50 border-2 border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs rounded-lg transition-all flex items-center gap-1 cursor-pointer"
              >
                Vouch <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Vouch Candidates */}
          {unverifiedPeers.length > 0 && (
            <div>
              <div className="text-xs font-bold text-slate-800 mb-2">Unverified Classmates on Campus:</div>
              <div className="space-y-1.5">
                {unverifiedPeers.map(peer => (
                  <div key={peer.id} className="flex items-center justify-between p-2.5 bg-[#f4f4f0] border-2 border-black rounded-lg">
                    <div>
                      <div className="font-black text-xs text-black">@{peer.alias}</div>
                      <div className="text-[11px] font-semibold text-slate-700">{peer.dept} &apos;{String(peer.batch_year).slice(-2)} • Sec {peer.section}</div>
                    </div>
                    <button
                      onClick={() => handleVouch(peer.alias)}
                      disabled={currentUser.vouch_tokens_available <= 0}
                      className="px-2.5 py-1 bg-[#ffd400] hover:bg-[#9eff00] border-2 border-black text-black rounded text-xs font-black transition-all disabled:opacity-40 cursor-pointer"
                    >
                      Vouch Peer
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {statusMessage && (
            <div className={`p-3 rounded-lg text-xs font-bold border-2 border-black ${
              statusMessage.isError 
                ? 'bg-[#ffe4e6] text-black' 
                : 'bg-[#dcfce7] text-black'
            }`}>
              {statusMessage.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
