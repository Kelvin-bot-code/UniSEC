import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { getRawStudentDirectory } from '../../lib/studentDirectory';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';

interface CampusPulseBannerProps {
  activeSearch?: string;
  onFilterByBranch?: (branch: string) => void;
}

interface DirectoryStats {
  totalStudents: number;
  totalBranches: number;
  topBranches: Array<{ dept: string; count: number }>;
}

export const CampusPulseBanner: React.FC<CampusPulseBannerProps> = ({
  activeSearch = '',
  onFilterByBranch,
}) => {
  const { allUsers, threads, communities, currentUser, isAuthenticated } = useUni();
  const [showArchitecture, setShowArchitecture] = useState(false);
  const [directoryStats, setDirectoryStats] = useState<DirectoryStats>({
    totalStudents: 0,
    totalBranches: 0,
    topBranches: [],
  });

  useEffect(() => {
    let cancelled = false;
    getRawStudentDirectory().then((records) => {
      if (cancelled) return;
      const deptCounts: Record<string, number> = {};
      for (const r of records) {
        deptCounts[r.dept] = (deptCounts[r.dept] || 0) + 1;
      }
      const topBranches = Object.entries(deptCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([dept, count]) => ({ dept, count }));

      setDirectoryStats({
        totalStudents: records.length,
        totalBranches: Object.keys(deptCounts).length,
        topBranches,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const openSlots = useMemo(
    () =>
      threads.reduce(
        (acc, t) => acc + Math.max(0, t.total_slots - t.filled_slots),
        0
      ),
    [threads]
  );

  return (
    <div className="rounded-2xl specular-card p-3.5 sm:p-4 space-y-3">
      {/* Top KPI Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#9eff00] border-2 border-black text-[11px] font-mono-code font-black text-black">
            <span className="w-2 h-2 rounded-full bg-black animate-pulse" />
            Saveetha Campus
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono-code text-slate-800 font-bold">
            <span className="inline-flex items-center gap-1" title="Verified Saveetha Students in Registry">
              <Database className="w-3.5 h-3.5 text-cyan-700" />
              <strong className="text-black">{directoryStats.totalStudents.toLocaleString()}</strong> Enrolled
            </span>
            <span className="text-slate-400">•</span>
            <span className="inline-flex items-center gap-1" title="Active Students Onboarded in Supabase">
              <Users className="w-3.5 h-3.5 text-indigo-700" />
              <strong className="text-black">{allUsers.length}</strong> Onboarded
            </span>
            <span className="text-slate-400 hidden sm:inline">•</span>
            <span className="hidden sm:inline-flex items-center gap-1" title="Active Squad Threads & Open Slots">
              <Activity className="w-3.5 h-3.5 text-fuchsia-700" />
              <strong className="text-black">{threads.length}</strong> Squads ({openSlots} slots open)
            </span>
          </div>
        </div>

        <button
          onClick={() => {
            sounds.playClick();
            setShowArchitecture((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f4f4f0] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-[11px] font-mono-code font-bold text-black transition-all cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
          <span>Campus Directory</span>
          {showArchitecture ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Real Campus Branch Distribution Strip */}
      <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
        <span className="text-[10px] font-mono-code text-slate-700 font-bold uppercase tracking-wider shrink-0 mr-1">
          {directoryStats.totalBranches} Branches:
        </span>
        {directoryStats.topBranches.map(({ dept, count }) => {
          const isActive = activeSearch.toLowerCase() === dept.toLowerCase();
          const isMyBranch = isAuthenticated && currentUser.dept === dept;
          return (
            <button
              key={dept}
              onClick={() => {
                sounds.playClick();
                onFilterByBranch?.(dept);
              }}
              title={`Filter threads matching ${dept} (${count} verified SEC students)`}
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono-code font-black border-2 border-black transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#ff66a3] text-black shadow-[2px_2px_0_#000]'
                  : isMyBranch
                  ? 'bg-[#4ade80] text-black shadow-[2px_2px_0_#000]'
                  : 'bg-[#f4f4f0] text-black hover:bg-[#ffd400]'
              }`}
            >
              <span>{dept}</span>
              <span className="text-slate-700 font-bold">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Privacy Summary */}
      {showArchitecture && (
        <div className="pt-3 border-t-2 border-black/15 grid grid-cols-1 md:grid-cols-3 gap-2.5 animate-fade-in">
          <div className="p-3 rounded-xl bg-[#ecfeff] border-2 border-black space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-anime font-black text-black">
              <Database className="w-3.5 h-3.5 text-cyan-700" />
              1. SEC Barcode &amp; Directory Gate
            </div>
            <p className="text-[10px] font-mono-code text-slate-800 leading-relaxed font-semibold">
              Validates 12-digit Saveetha Register Numbers against {directoryStats.totalStudents.toLocaleString()} enrolled records before issuing any session.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#fef3c7] border-2 border-black space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-anime font-black text-black">
              <Lock className="w-3.5 h-3.5 text-amber-700" />
              2. Private Identity RLS Vault
            </div>
            <p className="text-[10px] font-mono-code text-slate-800 leading-relaxed font-semibold">
              Legal name &amp; SEC reg_no live in a strict row-level isolated vault (`auth.uid() = id`); never exposed on public boards.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#f3e8ff] border-2 border-black space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-anime font-black text-black">
              <Layers className="w-3.5 h-3.5 text-purple-700" />
              3. Pseudonymous Reputation Engine
            </div>
            <p className="text-[10px] font-mono-code text-slate-800 leading-relaxed font-semibold">
              Squads, Blind Matcher, and 🪙 Credit Tiers operate purely on `@alias`, cohort badge, and reliability across {communities.length} hubs.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
