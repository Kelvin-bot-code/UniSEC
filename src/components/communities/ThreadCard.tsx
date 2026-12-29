import React from 'react';
import { Users, Clock, ShieldCheck, Tag, ArrowRight, Zap, Lock, Settings, CheckCircle2, Hourglass, Sparkles, GitBranch } from 'lucide-react';
import { Thread, IntentType } from '../../types';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';

interface ThreadCardProps {
  thread: Thread;
  onOpenSquad: (thread: Thread) => void;
}

const INTENT_BADGES: Record<IntentType, { label: string; bg: string; text: string; dot: string }> = {
  looking_for_team: { label: 'Looking for Team', bg: 'bg-[#c7d2fe] border-black', text: 'text-black', dot: 'bg-indigo-700' },
  pitching_idea: { label: 'Pitching an Idea', bg: 'bg-[#f5d0fe] border-black', text: 'text-black', dot: 'bg-purple-700' },
  study_partner: { label: 'Study Sprint', bg: 'bg-[#a5f3fc] border-black', text: 'text-black', dot: 'bg-cyan-700' },
  ride_split: { label: 'Ride / Cabs', bg: 'bg-[#9eff00] border-black', text: 'text-black', dot: 'bg-emerald-800' },
};

export const ThreadCard: React.FC<ThreadCardProps> = ({ thread, onOpenSquad }) => {
  const { currentUser, isAuthenticated, squadMembers } = useUni();

  const badge = INTENT_BADGES[thread.intent_type] || INTENT_BADGES.looking_for_team;
  const isLocked = thread.status === 'squad_full' || thread.status === 'completed';

  // Smart Role Detection
  const isCreator = thread.creator_id === currentUser.id || thread.creator_alias === currentUser.alias;
  const members = squadMembers[thread.id] || [];
  const myMembership = members.find(m => m.user_id === currentUser.id || m.user_alias === currentUser.alias);
  const isAcceptedMember = myMembership?.status === 'accepted';
  const hasApplied = myMembership?.status === 'applied';

  // Algorithmic Skill-Fit & Cross-Dept Synergy Calculation
  const userSkillsLower = (currentUser.skills || []).map(s => s.toLowerCase());
  const matchedTags = thread.skill_tags.filter(tag => {
    const t = tag.toLowerCase();
    return userSkillsLower.some(us => us.includes(t) || t.includes(us));
  });
  const isCrossDept =
    isAuthenticated &&
    !isCreator &&
    !!currentUser.dept &&
    !thread.creator_cohort.toUpperCase().startsWith(currentUser.dept.toUpperCase());
  const skillFitPct =
    thread.skill_tags.length > 0 && matchedTags.length > 0
      ? Math.min(99, Math.round(58 + (matchedTags.length / thread.skill_tags.length) * 32 + (isCrossDept ? 9 : 4)))
      : 0;

  // Dynamic Neo-Brutalist button styling
  let buttonLabel = 'Apply / Squad';
  let ButtonIcon = ArrowRight;
  let buttonClass = 'bg-[#4ade80] hover:bg-[#1ac2ff] text-black border-2 border-black shadow-[3px_3px_0_#000]';

  if (isCreator) {
    if (isLocked) {
      buttonLabel = 'Manage Locked Squad';
      ButtonIcon = Lock;
      buttonClass = 'bg-[#9eff00] hover:bg-[#4ade80] text-black border-2 border-black shadow-[3px_3px_0_#000]';
    } else {
      buttonLabel = `Manage Squad (${thread.filled_slots}/${thread.total_slots})`;
      ButtonIcon = Settings;
      buttonClass = 'bg-[#ff66a3] hover:bg-[#ffd400] text-black border-2 border-black shadow-[3px_3px_0_#000]';
    }
  } else if (isAcceptedMember) {
    if (isLocked) {
      buttonLabel = 'View Teammates';
      ButtonIcon = Lock;
      buttonClass = 'bg-[#9eff00] hover:bg-[#4ade80] text-black border-2 border-black shadow-[3px_3px_0_#000]';
    } else {
      buttonLabel = 'Accepted Member';
      ButtonIcon = CheckCircle2;
      buttonClass = 'bg-[#a5f3fc] hover:bg-[#1ac2ff] text-black border-2 border-black shadow-[3px_3px_0_#000]';
    }
  } else if (hasApplied) {
    buttonLabel = 'Pending Review';
    ButtonIcon = Hourglass;
    buttonClass = 'bg-[#ffd400] text-black border-2 border-black shadow-[3px_3px_0_#000]';
  } else if (isLocked) {
    buttonLabel = 'Squad Full';
    ButtonIcon = Lock;
    buttonClass = 'bg-[#f4f4f0] text-slate-700 border-2 border-black';
  }

  return (
    <div className="group relative p-4 sm:p-5 rounded-2xl specular-card overflow-hidden">
      {/* Top Metadata Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Intent Badge */}
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono-code font-black px-2.5 py-0.5 rounded-full border-2 ${badge.bg} ${badge.text}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot} animate-pulse`} />
            {badge.label}
          </span>

          {thread.is_boosted && (
            <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-[#ffd400] border-2 border-black text-black flex items-center gap-1">
              <Zap className="w-3 h-3 fill-black" />
              PRIORITY BOOST
            </span>
          )}

          {isLocked && (
            <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-[#4ade80] border-2 border-black text-black flex items-center gap-1">
              <Lock className="w-3 h-3" />
              SQUAD LOCKED
            </span>
          )}

          {isCreator && (
            <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-[#e9d5ff] border-2 border-black text-black">
              YOUR POST
            </span>
          )}

          {skillFitPct > 0 && !isCreator && (
            <span
              className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-[#a5f3fc] border-2 border-black text-black flex items-center gap-1"
              title={`Matches ${matchedTags.length}/${thread.skill_tags.length} of your listed skills`}
            >
              <Sparkles className="w-3 h-3" />
              {skillFitPct}% SKILL FIT
            </span>
          )}

          {isCrossDept && (
            <span
              className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded-full bg-[#ff66a3] border-2 border-black text-black flex items-center gap-1"
              title="Interdisciplinary build team outside your home department"
            >
              <GitBranch className="w-3 h-3" />
              CROSS-DEPT SYNC
            </span>
          )}
        </div>

        {/* Deadline with Pill */}
        <div className="flex items-center gap-1 text-[11px] font-mono-code font-bold text-black bg-[#f4f4f0] px-2.5 py-0.5 rounded-md border-2 border-black">
          <Clock className="w-3 h-3 text-black" />
          <span>{thread.deadline}</span>
        </div>
      </div>

      {/* Title & Content */}
      <h3 className="font-anime font-black text-lg sm:text-xl text-black group-hover:text-indigo-700 transition-colors line-clamp-1 tracking-tight">
        {thread.title}
      </h3>
      <p className="text-xs sm:text-[13px] text-slate-700 mt-1 line-clamp-2 leading-relaxed font-semibold">
        {thread.content}
      </p>

      {/* Skill Tags */}
      {thread.skill_tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {thread.skill_tags.map(tag => (
            <span 
              key={tag} 
              className="text-[10px] font-mono-code font-bold px-2.5 py-0.5 rounded-md bg-[#f4f4f0] border border-black text-black"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Bottom Bar: Creator info & Tactical Slot Battery */}
      <div className="mt-4 pt-3 border-t-2 border-black/15 flex items-center justify-between gap-2">
        {/* Creator Info */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#ff66a3] border-2 border-black text-[11px] font-black text-black flex items-center justify-center font-anime">
            {thread.creator_alias[0].toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black text-black">@{thread.creator_alias}</span>
              <span className="text-[10px] text-slate-700 font-mono-code font-bold">({thread.creator_cohort})</span>
            </div>
            <div className="text-[10px] text-emerald-700 font-mono-code font-black flex items-center gap-0.5">
              <ShieldCheck className="w-3 h-3" />
              {thread.creator_reliability}% Reliability
            </div>
          </div>
        </div>

        {/* Squad Counter & Action */}
        <div className="flex items-center gap-3">
          {/* Segmented Slot Battery */}
          <div className="text-right hidden sm:block">
            <div className="text-xs font-mono-code font-black text-black flex items-center gap-1 justify-end">
              <Users className="w-3.5 h-3.5 text-black" />
              <span>{thread.filled_slots} / {thread.total_slots} Slots</span>
            </div>
            <div className="flex gap-1 mt-1 justify-end">
              {Array.from({ length: thread.total_slots }).map((_, i) => (
                <div 
                  key={i}
                  className={`w-3.5 h-2 rounded-xs border border-black transition-colors ${
                    i < thread.filled_slots 
                      ? isLocked ? 'bg-[#4ade80]' : 'bg-[#6366f1]'
                      : 'bg-[#e5e7eb]'
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            onClick={() => {
              sounds.playClick();
              onOpenSquad(thread);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-anime font-black transition-all flex items-center gap-1.5 cursor-pointer ${buttonClass}`}
          >
            <span>{buttonLabel}</span>
            <ButtonIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
