import React, { useState } from 'react';
import { X, Building2, Sparkles, Send } from 'lucide-react';
import { useUni } from '../../context/UniContext';

interface RequestCommunityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RequestCommunityModal: React.FC<RequestCommunityModalProps> = ({ isOpen, onClose }) => {
  const { requestSubCommunity, currentUser } = useUni();
  const [title, setTitle] = useState('');
  const [departmentOrClub, setDepartmentOrClub] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !departmentOrClub.trim()) return;

    requestSubCommunity({
      title,
      departmentOrClub,
      reason,
    });

    setIsSubmitted(true);
    setTimeout(() => {
      setIsSubmitted(false);
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-md overflow-hidden shadow-[10px_10px_0_#000] text-black">
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#ff66a3]">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-black" />
            <h2 className="font-display font-black text-2xl text-black uppercase tracking-wide">Request Sub-Community</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 bg-[#fcfbf6]">
          <div className="p-3 bg-[#fffbeb] border-2 border-black rounded-xl text-xs text-slate-900 leading-relaxed font-semibold">
            <div className="font-black text-black flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Club &amp; Department Request Flow
            </div>
            Verified student clubs (e.g., GDSC, Robotics Club, IEEE) or department reps can spin up dedicated sub-communities without bloating main navigation.
          </div>

          <div>
            <label className="block text-xs font-black text-black mb-1">
              Community / Club Title
            </label>
            <input
              type="text"
              placeholder="e.g. SEC Autonomous Drone Team or CSE Web3 Guild"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-white border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-black text-black mb-1">
              Department / Host Student Organization
            </label>
            <input
              type="text"
              placeholder="e.g. Dept of Computing / ACM Student Chapter"
              value={departmentOrClub}
              onChange={(e) => setDepartmentOrClub(e.target.value)}
              className="w-full bg-white border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-black text-black mb-1">
              Community Focus &amp; Purpose
            </label>
            <textarea
              rows={3}
              placeholder="Briefly state who will collaborate here and what squads will form..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-white border-2 border-black rounded-lg p-2.5 text-xs font-semibold text-black placeholder-slate-500 focus:outline-none"
              required
            />
          </div>

          {isSubmitted ? (
            <div className="p-3 bg-[#9eff00] border-2 border-black rounded-xl text-xs text-black font-black text-center">
              ✓ Sub-community request submitted under @{currentUser.alias}!
            </div>
          ) : (
            <button
              type="submit"
              className="unisec-neo-window-btn w-full justify-center"
            >
              <Send className="w-3.5 h-3.5" /> Submit Request to Admin Queue
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
