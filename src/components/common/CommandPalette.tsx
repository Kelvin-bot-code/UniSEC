import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Users,
  Radio,
  Trophy,
  Sparkles,
  Coins,
  CreditCard,
  QrCode,
  Ticket,
  Database,
  UserCheck,
  ArrowRight,
  GraduationCap,
  Command,
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { searchRealStudents } from '../../lib/studentDirectory';
import { UserProfile } from '../../types';
import { sounds } from '../../lib/soundEffects';

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTab: (tab: 'communities' | 'matcher' | 'arena' | 'projects' | 'bingo' | 'hangout') => void;
  onOpenModal: (modal: 'auth' | 'vouch' | 'ledger' | 'qr' | 'database' | 'credit') => void;
}

interface PaletteItem {
  id: string;
  category: 'Navigation' | 'Campus Utility' | 'Active Squads' | 'Saveetha Registry (5,040)';
  title: string;
  subtitle: string;
  badge?: string;
  icon: React.ElementType;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectTab,
  onOpenModal,
}) => {
  const { threads, communities, isAuthenticated } = useUni();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [studentResults, setStudentResults] = useState<UserProfile[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setCopiedText(null);
      setStudentResults([]);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || query.trim().length < 2) {
      setStudentResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchRealStudents(query, 8)
        .then((res) => {
          if (!cancelled) setStudentResults(res);
        })
        .catch(() => {
          if (!cancelled) setStudentResults([]);
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const staticActions: PaletteItem[] = [
      {
        id: 'nav-communities',
        category: 'Navigation',
        title: 'Mindsets & Build Squads',
        subtitle: `Browse all ${communities.length} campus hubs and squad threads`,
        badge: 'TAB',
        icon: Users,
        run: () => {
          onSelectTab('communities');
          onClose();
        },
      },
      {
        id: 'nav-matcher',
        category: 'Navigation',
        title: 'Blind Classmate Matcher',
        subtitle: 'Pair with verified students in your SEC cohort',
        badge: 'TAB',
        icon: Radio,
        run: () => {
          onSelectTab('matcher');
          onClose();
        },
      },
      {
        id: 'nav-arena',
        category: 'Navigation',
        title: 'Competitive Campus Arena & Dept Wars',
        subtitle: 'Bug Fixes, Krillion, MCQ Blitz & Startup Pitch Quick Storm',
        badge: 'ARENA',
        icon: Trophy,
        run: () => {
          onSelectTab('arena');
          onClose();
        },
      },
      {
        id: 'nav-projects',
        category: 'Navigation',
        title: 'Projects — 3D Neuron Build Lab',
        subtitle: 'Track ongoing mini builds, AI reviews & project coin leaderboard',
        badge: '3D',
        icon: Sparkles,
        run: () => {
          onSelectTab('projects');
          onClose();
        },
      },
      {
        id: 'nav-bingo',
        category: 'Navigation',
        title: 'Campus IRL Bingo & Dept Leaderboard',
        subtitle: 'Scan physical QR passports and track branch standings',
        badge: 'TAB',
        icon: Trophy,
        run: () => {
          onSelectTab('bingo');
          onClose();
        },
      },
      {
        id: 'nav-anime',
        category: 'Navigation',
        title: 'Campus Anime Guild & Watch Parties',
        subtitle: 'Join verified SEC anime guilds & campus screening squads',
        badge: 'TAB',
        icon: Sparkles,
        run: () => {
          onSelectTab('hangout');
          onClose();
        },
      },
      {
        id: 'modal-credit',
        category: 'Campus Utility',
        title: 'Campus Trust Credit Line (0% Interest)',
        subtitle: 'Instant 🪙 micro-credit drawdown, repay, & merit tier check',
        badge: '🪙 CREDIT',
        icon: CreditCard,
        run: () => {
          onClose();
          onOpenModal('credit');
        },
      },
      {
        id: 'modal-ledger',
        category: 'Campus Utility',
        title: 'Trust Score & Coin Ledger',
        subtitle: 'View reliability score breakdown, coin rewards, & Squad Split calculator',
        badge: 'LEDGER',
        icon: Coins,
        run: () => {
          onClose();
          onOpenModal('ledger');
        },
      },
      {
        id: 'modal-qr',
        category: 'Campus Utility',
        title: 'Physical SHA-256 QR Student Passport',
        subtitle: 'Present your verified QR badge for IRL peer check-ins',
        badge: 'PASSPORT',
        icon: QrCode,
        run: () => {
          onClose();
          onOpenModal('qr');
        },
      },
      {
        id: 'modal-vouch',
        category: 'Campus Utility',
        title: 'Peer Vouch Allocation',
        subtitle: 'Endorse reliable teammates to boost their trust tier',
        badge: 'VOUCH',
        icon: Ticket,
        run: () => {
          onClose();
          onOpenModal('vouch');
        },
      },
      {
        id: 'modal-db',
        category: 'Campus Utility',
        title: 'Database Status',
        subtitle: 'Check live Supabase connection & table sync',
        badge: 'DB',
        icon: Database,
        run: () => {
          onClose();
          onOpenModal('database');
        },
      },
      {
        id: 'modal-auth',
        category: 'Campus Utility',
        title: isAuthenticated ? 'Student Identity & Account Settings' : 'Sign In / Verify Saveetha ID',
        subtitle: 'Scan 12-digit SEC barcode or upload ID card photo',
        badge: 'ID GATE',
        icon: UserCheck,
        run: () => {
          onClose();
          onOpenModal('auth');
        },
      },
    ];

    const filteredStatic = q
      ? staticActions.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q) ||
            (item.badge && item.badge.toLowerCase().includes(q))
        )
      : staticActions;

    const threadItems: PaletteItem[] = threads
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.creator_alias.toLowerCase().includes(q) ||
          t.creator_cohort.toLowerCase().includes(q) ||
          t.skill_tags.some((tag) => tag.toLowerCase().includes(q))
        );
      })
      .slice(0, 6)
      .map((t) => ({
        id: `thread-${t.id}`,
        category: 'Active Squads',
        title: t.title,
        subtitle: `@${t.creator_alias} (${t.creator_cohort}) • ${t.filled_slots}/${t.total_slots} slots`,
        badge: t.skill_tags[0] ? `#${t.skill_tags[0]}` : 'SQUAD',
        icon: Users,
        run: () => {
          onSelectTab('communities');
          onClose();
        },
      }));

    const studentItems: PaletteItem[] =
      q.length >= 2
        ? studentResults.map((s) => ({
            id: `student-${s.reg_no}`,
            category: 'Saveetha Registry (5,040)',
            title: `${s.legal_name} (${s.reg_no})`,
            subtitle: `${s.dept} '${String(s.batch_year).slice(-2)} • Sec ${s.section} • Verified SEC ID`,
            badge: `${s.dept} '${String(s.batch_year).slice(-2)}`,
            icon: GraduationCap,
            run: () => {
              navigator.clipboard?.writeText(s.reg_no).catch(() => {});
              setCopiedText(`Copied SEC Reg No ${s.reg_no} (${s.legal_name})`);
            },
          }))
        : [];

    return [...filteredStatic, ...threadItems, ...studentItems];
  }, [query, threads, communities.length, isAuthenticated, studentResults, onSelectTab, onOpenModal, onClose]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      sounds.playClick();
      items[selectedIndex].run();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border-[3px] border-black rounded-2xl shadow-[10px_10px_0_#000] overflow-hidden text-black"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b-[3px] border-black bg-[#ffd400]">
          <Search className="w-4 h-4 text-black shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 5,040 SEC students (name / reg no / branch), squads, or commands..."
            className="w-full bg-white border-2 border-black rounded-lg px-3 py-1.5 text-sm font-bold text-black placeholder:text-slate-500 focus:outline-none font-mono-code"
          />
          <kbd className="hidden sm:inline-block px-2 py-1 text-[10px] font-mono-code font-black text-black bg-white border-2 border-black rounded">
            ESC
          </kbd>
          <button
            onClick={onClose}
            className="text-black bg-white hover:bg-[#ff66a3] border-2 border-black p-1 rounded-lg cursor-pointer"
            aria-label="Close Command Palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {copiedText && (
          <div className="px-4 py-2 bg-[#9eff00] border-b-2 border-black text-xs font-mono-code font-black text-black">
            {copiedText}
          </div>
        )}

        {/* Results List */}
        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1 bg-[#fcfbf6]">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs font-mono-code font-bold text-slate-700">
              No matches found for &ldquo;{query}&rdquo;. Try typing a student name, 12-digit SEC reg number, branch (CSE, ECE, AI&amp;DS), or action.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    sounds.playClick();
                    item.run();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer border-2 ${
                    isSelected
                      ? 'bg-[#9eff00] border-black text-black shadow-[3px_3px_0_#000]'
                      : 'border-transparent hover:bg-white hover:border-black text-black'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-white text-black' : 'bg-[#f4f4f0] text-black'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black text-black truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] font-mono-code font-semibold text-slate-700 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge && (
                      <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-white text-black border border-black">
                        {item.badge}
                      </span>
                    )}
                    <ArrowRight className="w-3.5 h-3.5 text-black" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="px-4 py-2 border-t-[3px] border-black bg-[#f4f4f0] flex items-center justify-between text-[10px] font-mono-code font-bold text-black">
          <span className="flex items-center gap-1.5">
            <Command className="w-3 h-3 text-black" />
            Tip: Type 2+ characters to search all 5,040 Saveetha students
          </span>
          <span>↑↓ Navigate • Enter Select</span>
        </div>
      </div>
    </div>
  );
};
