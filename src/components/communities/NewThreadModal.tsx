import React, { useState, useEffect } from 'react';
import { X, Plus, Tag, Users, Calendar, ShieldAlert } from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { IntentType } from '../../types';

interface NewThreadModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCommunityId?: string;
}

export const NewThreadModal: React.FC<NewThreadModalProps> = ({ 
  isOpen, 
  onClose, 
  defaultCommunityId 
}) => {
  const { communities, createThread, isAuthenticated } = useUni();

  const [communityId, setCommunityId] = useState(defaultCommunityId || communities[0]?.id || '');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [intentType, setIntentType] = useState<IntentType>('looking_for_team');
  const [totalSlots, setTotalSlots] = useState(4);
  const [deadline, setDeadline] = useState('In 3 days');
  const [skillTagsInput, setSkillTagsInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (defaultCommunityId) {
      setCommunityId(defaultCommunityId);
    } else if ((!communityId || !communities.some(c => c.id === communityId)) && communities[0]?.id) {
      setCommunityId(communities[0].id);
    }
  }, [defaultCommunityId, communities, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim() || !content.trim()) return;

    const tags = skillTagsInput
      .split(',')
      .map(t => t.trim().replace(/^#/, ''))
      .filter(Boolean);

    setIsSubmitting(true);
    const res = await createThread({
      communityId: communityId || communities[0]?.id || '',
      title,
      content,
      intentType,
      totalSlots,
      deadline,
      skillTags: tags.length ? tags : ['Collab', 'Campus'],
    });
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Sign in required to publish thread.');
      return;
    }

    setTitle('');
    setContent('');
    setSkillTagsInput('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-lg overflow-hidden shadow-[10px_10px_0_#000] text-black">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#e0f2fe]">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-black" />
            <h2 className="font-display font-black text-2xl text-black uppercase tracking-wide">Post Structured Intent Thread</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto bg-[#fcfbf6]">
          {!isAuthenticated && (
            <div className="p-3 bg-[#ffd400] border-2 border-black rounded-xl text-xs text-black font-bold flex items-center gap-2 font-mono-code">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Please Sign In with your Saveetha ID before publishing an intent thread.</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 bg-[#ffe4e6] border-2 border-black rounded-xl text-xs text-black font-bold flex items-center gap-2 font-mono-code">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {/* Community Hub selection */}
          <div>
            <label className="block text-xs font-black text-black mb-1">
              Select Mindset Hub
            </label>
            <select
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
              className="w-full bg-white border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black focus:outline-none"
            >
              {communities.map(c => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>

          {/* Intent Type Grid */}
          <div>
            <label className="block text-xs font-black text-black mb-1.5">
              Intent Type
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { id: 'looking_for_team', label: 'Looking for Team' },
                { id: 'pitching_idea', label: 'Pitching an Idea' },
                { id: 'study_partner', label: 'Study Partner' },
                { id: 'ride_split', label: 'Ride / Travel Split' },
              ].map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIntentType(item.id as IntentType)}
                  className={`p-2.5 rounded-lg border-2 border-black text-left font-bold transition-all ${
                    intentType === item.id
                      ? 'bg-[#9eff00] text-black font-black shadow-[2px_2px_0_#000]'
                      : 'bg-white text-black hover:bg-[#f4f4f0]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-black text-black mb-1">
              Thread Title (Action-Oriented)
            </label>
            <input
              type="text"
              placeholder="e.g. Need 1 Full-Stack Dev for Smart India Hackathon"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-white border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
              required
            />
          </div>

          {/* Pitch / Requirements */}
          <div>
            <label className="block text-xs font-black text-black mb-1">
              Pitch &amp; Squad Requirements
            </label>
            <textarea
              rows={3}
              placeholder="Explain what you are building, what spots are needed, and meeting locations..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full bg-white border-2 border-black rounded-lg p-2.5 text-xs font-semibold text-black placeholder-slate-500 focus:outline-none"
              required
            />
          </div>

          {/* Slots & Deadline */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black text-black mb-1 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Total Squad Spots
              </label>
              <select
                value={totalSlots}
                onChange={(e) => setTotalSlots(Number(e.target.value))}
                className="w-full bg-white border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black"
              >
                {[2, 3, 4, 5, 6, 8].map(num => (
                  <option key={num} value={num}>{num} Members</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-black text-black mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Deadline
              </label>
              <input
                type="text"
                placeholder="e.g. In 2 days"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full bg-white border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black"
              />
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-black text-black mb-1 flex items-center gap-1">
              <Tag className="w-3.5 h-3.5" /> Skill / Mindset Tags (Comma-separated)
            </label>
            <input
              type="text"
              placeholder="React, PyTorch, Figma, NightOwl"
              value={skillTagsInput}
              onChange={(e) => setSkillTagsInput(e.target.value)}
              className="w-full bg-white border-2 border-black rounded-lg px-3 py-2 text-xs font-bold text-black placeholder-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !isAuthenticated}
            className="unisec-neo-window-btn w-full justify-center disabled:opacity-50"
          >
            {isSubmitting ? 'Publishing to Enclave...' : 'Publish Intent Thread Under @alias'}
          </button>
        </form>
      </div>
    </div>
  );
};
