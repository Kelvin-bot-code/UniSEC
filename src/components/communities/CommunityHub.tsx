import React, { useState } from 'react';
import {
  Rocket,
  Briefcase,
  Cpu,
  BookOpen,
  Car,
  Plus,
  Filter,
  Search,
  Sparkles,
  Building2,
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { ThreadCard } from './ThreadCard';
import { SquadDrawer } from './SquadDrawer';
import { NewThreadModal } from './NewThreadModal';
import { RequestCommunityModal } from './RequestCommunityModal';
import { NeoWindowCard } from '../common/NeoWindowCard';
import { Thread } from '../../types';

const ICON_MAP: Record<string, React.ElementType> = {
  Rocket,
  Briefcase,
  Cpu,
  BookOpen,
  Car,
};

interface CommunityHubProps {
  onShipThreadToArena?: (thread: Thread) => void;
}

export const CommunityHub: React.FC<CommunityHubProps> = ({ onShipThreadToArena }) => {
  const { communities, subCommunityRequests, threads } = useUni();

  const [selectedCommunitySlug, setSelectedCommunitySlug] = useState<string>('all');
  const [selectedIntent, setSelectedIntent] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeThreadForSquad, setActiveThreadForSquad] = useState<Thread | null>(null);
  const [isNewThreadOpen, setIsNewThreadOpen] = useState(false);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);

  const filteredThreads = threads.filter((thread) => {
    if (selectedCommunitySlug !== 'all') {
      const comm = communities.find((c) => c.slug === selectedCommunitySlug);
      if (comm && thread.community_id !== comm.id) return false;
    }
    if (selectedIntent !== 'all' && thread.intent_type !== selectedIntent) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = thread.title.toLowerCase().includes(q);
      const matchContent = thread.content.toLowerCase().includes(q);
      const matchTag = thread.skill_tags.some((t) => t.toLowerCase().includes(q));
      const matchCohort = thread.creator_cohort.toLowerCase().includes(q);
      if (!matchTitle && !matchContent && !matchTag && !matchCohort) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-4">
      <NeoWindowCard
        windowTitle="UNISEC // BUILD SQUADS"
        windowTag="SAVEETHA SEC"
        accent="cream"
      >
        <div className="space-y-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ffd400] border-2 border-black text-black text-[11px] font-mono-code font-black">
            <Sparkles className="w-3.5 h-3.5" />
            CAMPUS SQUADS
          </div>
          <h1 className="font-display font-black text-4xl sm:text-5xl text-black uppercase tracking-wide">
            Stop scrolling chaotic chats. Find your build squad.
          </h1>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsNewThreadOpen(true)}
              className="unisec-neo-window-btn !mt-0"
            >
              <Plus className="w-4 h-4" />
              Post Intent Thread
            </button>
            <button
              type="button"
              onClick={() => setIsRequestModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-white hover:bg-[#ff66a3] border-[3px] border-black shadow-[3px_3px_0_#000] text-xs font-extrabold text-black transition-all cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              Request Sub-Community
            </button>
          </div>
        </div>
      </NeoWindowCard>

      {/* 5 Mindset Topic Hubs Pills */}
      <div className="specular-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono-code font-black text-black uppercase tracking-wider">
            Mindset Topic Hubs
          </span>
          <span className="text-[11px] font-mono-code font-bold px-2 py-0.5 rounded bg-[#ffd400] border border-black text-black">
            {communities.length} Boards
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedCommunitySlug('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-anime font-black transition-all border-2 border-black ${
              selectedCommunitySlug === 'all'
                ? 'bg-[#9eff00] text-black shadow-[2px_2px_0_#000]'
                : 'bg-[#f4f4f0] text-slate-800 hover:bg-[#ff66a3]'
            }`}
          >
            All Mindsets ({threads.length})
          </button>

          {communities.map((comm) => {
            const Icon = ICON_MAP[comm.icon] || Sparkles;
            const isSelected = selectedCommunitySlug === comm.slug;
            return (
              <button
                key={comm.id}
                onClick={() => setSelectedCommunitySlug(comm.slug)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-anime font-black transition-all border-2 border-black ${
                  isSelected
                    ? 'bg-[#9eff00] text-black shadow-[2px_2px_0_#000]'
                    : 'bg-[#f4f4f0] text-slate-800 hover:bg-[#1ac2ff]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-black" />
                <span>{comm.title}</span>
              </button>
            );
          })}
        </div>

        {/* Sub-Community Requests Banner */}
        {subCommunityRequests.length > 0 && (
          <div className="p-2.5 bg-[#fffbeb] border-2 border-black rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-black" />
              <span className="text-black font-black">{subCommunityRequests[0].title}</span>
              <span className="text-slate-700 font-mono-code text-[11px]">
                by @{subCommunityRequests[0].requester_alias}
              </span>
            </div>
            <span className="text-[10px] text-black font-black px-2 py-0.5 rounded bg-[#ffd400] border border-black">
              Pending Approval
            </span>
          </div>
        )}

        {/* Search & Intent Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-600" />
            <input
              type="text"
              placeholder="Search threads by tag, branch (CSE/ECE), hackathon, tech stack..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#f4f4f0] border-2 border-black rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-black hidden sm:inline mr-0.5" />
            {[
              { id: 'all', label: 'All Intents' },
              { id: 'looking_for_team', label: 'Teammates' },
              { id: 'pitching_idea', label: 'Idea Pitches' },
              { id: 'study_partner', label: 'Study Sprints' },
              { id: 'ride_split', label: 'Ride Splits' },
            ].map((filter) => (
              <button
                key={filter.id}
                onClick={() => setSelectedIntent(filter.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border-2 border-black transition-all ${
                  selectedIntent === filter.id
                    ? 'bg-[#ffd400] text-black shadow-[2px_2px_0_#000]'
                    : 'bg-white text-slate-800 hover:bg-[#e0f2fe]'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Structured Intent Threads Feed */}
      <div className="space-y-4">
        {filteredThreads.length === 0 ? (
          <div className="p-10 text-center specular-card rounded-2xl">
            <Rocket className="w-9 h-9 text-black mx-auto mb-2" />
            <div className="font-display font-black text-2xl text-black uppercase">
              No threads found
            </div>
            <p className="text-xs font-semibold text-slate-700 mt-1">
              Be the first to post a squad pitch in this mindset hub!
            </p>
          </div>
        ) : (
          filteredThreads.map((thread) => (
            <ThreadCard
              key={thread.id}
              thread={thread}
              onOpenSquad={(th) => setActiveThreadForSquad(th)}
            />
          ))
        )}
      </div>

      {/* Modals & Drawers */}
      <SquadDrawer
        thread={activeThreadForSquad}
        onClose={() => setActiveThreadForSquad(null)}
        onShipToArena={onShipThreadToArena}
      />

      <NewThreadModal
        isOpen={isNewThreadOpen}
        onClose={() => setIsNewThreadOpen(false)}
        defaultCommunityId={
          selectedCommunitySlug !== 'all'
            ? communities.find((c) => c.slug === selectedCommunitySlug)?.id
            : undefined
        }
      />

      <RequestCommunityModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
      />
    </div>
  );
};
