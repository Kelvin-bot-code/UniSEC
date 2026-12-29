import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bug,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  KeyRound,
  Lightbulb,
  ListChecks,
  Loader2,
  Medal,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Timer,
  Trophy,
  Users,
  Waves,
  XCircle,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useUni } from '../../context/UniContext';
import { DepartmentWars } from '../economy/DepartmentWars';
import { NeoWindowCard, NeoWindowAccent } from '../common/NeoWindowCard';
import { Thread } from '../../types';
import { sounds } from '../../lib/soundEffects';
import {
  ArenaRoundScoreEntry,
  ArenaStormCategory,
  fetchOrCreateSharedRound,
  fetchRoundScores,
  getSavedGeminiKey,
  gradeAnswerInstantly,
  PENALTY_PER_FAIL,
  saveGeminiKey,
  SharedArenaRound,
  StormQuestion,
  StormVerification,
  submitRoundScore,
} from '../../lib/geminiArena';

interface CampusArenaProps {
  preselectedThread?: Thread | null;
  onClearPreselectedThread?: () => void;
}

interface CategoryCardConfig {
  id: ArenaStormCategory;
  num: string;
  title: string;
  subtitle: string;
  metaLabel: string;
  badge: string;
  icon: React.ElementType;
  accent: NeoWindowAccent;
}

const ARENA_CATEGORIES: CategoryCardConfig[] = [
  {
    id: 'bug_fixes',
    num: '01',
    title: 'Bug Fixes',
    subtitle: 'Spot & patch broken Python, JS, SQL, or C++ snippets fast.',
    metaLabel: 'TIMED RUN',
    badge: 'PATCH CODE',
    icon: Bug,
    accent: 'pink',
  },
  {
    id: 'krillion',
    num: '02',
    title: 'Krillion',
    subtitle: 'Pick the rarest valid answer to dive deeper & score up to 100 pts.',
    metaLabel: 'RARITY DIVE',
    badge: 'KRILLION',
    icon: Waves,
    accent: 'sky',
  },
  {
    id: 'mcq',
    num: '03',
    title: 'MCQ Blitz',
    subtitle: '4-option CS, DSA, OS, DBMS & output-tracing speed quiz.',
    metaLabel: '4 OPTIONS',
    badge: 'SPEED QUIZ',
    icon: ListChecks,
    accent: 'lime',
  },
  {
    id: 'startup_pitch',
    num: '04',
    title: 'Startup & Tech Pitch',
    subtitle: 'Solve product bottlenecks & campus tech cases in 2–3 crisp points.',
    metaLabel: 'CASE SPRINT',
    badge: 'PRODUCT + ARCH',
    icon: Lightbulb,
    accent: 'yellow',
  },
];

interface StormResultItem {
  question: StormQuestion;
  userAnswer: string;
  failedAttempts: number;
  skipped: boolean;
  verification: StormVerification;
}

function formatStopwatch(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = Math.floor(safeMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((safeMs % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const CampusArena: React.FC<CampusArenaProps> = ({
  preselectedThread = null,
  onClearPreselectedThread,
}) => {
  const { currentUser, isAuthenticated, allUsers, addCoins } = useUni();

  const [viewMode, setViewMode] = useState<'storm' | 'standings'>('storm');
  const [geminiKey, setGeminiKey] = useState<string>(() => getSavedGeminiKey());
  const [keyInput, setKeyInput] = useState<string>(() => getSavedGeminiKey());
  const [showKeyEditor, setShowKeyEditor] = useState<boolean>(false);
  const [squadContextLabel, setSquadContextLabel] = useState<string | null>(null);

  // Shared Round + Speedrun State
  const [activeCategory, setActiveCategory] = useState<CategoryCardConfig | null>(null);
  const [activeRound, setActiveRound] = useState<SharedArenaRound | null>(null);
  const [phase, setPhase] = useState<'select' | 'loading' | 'playing' | 'summary'>('select');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);

  // Attempt-based & Instant Feedback State
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [wrongMcqIndices, setWrongMcqIndices] = useState<number[]>([]);
  const [attemptFeedback, setAttemptFeedback] = useState<StormVerification | null>(null);
  const [passedVerdict, setPassedVerdict] = useState<StormVerification | null>(null);

  const [results, setResults] = useState<StormResultItem[]>([]);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [roundLeaderboard, setRoundLeaderboard] = useState<ArenaRoundScoreEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live Stopwatch
  const startTimeRef = useRef<number>(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (preselectedThread) {
      setSquadContextLabel(preselectedThread.title);
      setViewMode('storm');
      onClearPreselectedThread?.();
    }
  }, [preselectedThread, onClearPreselectedThread]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 100);
    return () => clearInterval(id);
  }, [phase]);

  const questions = activeRound?.questions || [];
  const currentQuestion = questions[currentIdx] || null;

  const topBuilders = useMemo(() => {
    return [...allUsers]
      .map((u) => ({
        user: u,
        meritScore: Math.round(u.coin_balance + u.reliability_score * 5 + u.weekly_streak * 50),
      }))
      .sort((a, b) => b.meritScore - a.meritScore)
      .slice(0, 12);
  }, [allUsers]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveGeminiKey(keyInput);
    const clean = keyInput.trim();
    setGeminiKey(clean);
    if (clean) {
      setShowKeyEditor(false);
      setErrorMsg(null);
      sounds.playClick();
    }
  };

  const beginRoundQuestions = (cat: CategoryCardConfig, round: SharedArenaRound) => {
    setActiveRound(round);
    setResults([]);
    setCurrentIdx(0);
    setFailedAttempts(0);
    setWrongMcqIndices([]);
    setAttemptFeedback(null);
    setPassedVerdict(null);
    setShowHint(false);
    setEarnedCoins(0);
    setAnswer(cat.id === 'bug_fixes' ? round.questions[0]?.codeSnippet || '' : '');
    startTimeRef.current = Date.now();
    setElapsedMs(0);
    setPhase('playing');
  };

  const startQuickStorm = async (cat: CategoryCardConfig, forceRefresh = false) => {
    if (!geminiKey.trim()) {
      setShowKeyEditor(true);
      setErrorMsg('Arena API key is missing. Add a key to launch challenges.');
      return;
    }

    sounds.playClick();
    setErrorMsg(null);
    setActiveCategory(cat);
    setPhase('loading');

    try {
      const { round } = await fetchOrCreateSharedRound(geminiKey, cat.id, forceRefresh);
      beginRoundQuestions(cat, round);
      fetchRoundScores(round.roundId).then(setRoundLeaderboard).catch(() => {});
    } catch (err: any) {
      setPhase('select');
      setErrorMsg(err?.message || 'Could not load Quick Storm round. Please try again.');
    }
  };

  const finalizeStorm = async (finalResults: StormResultItem[]) => {
    const finalMs = Math.max(100, Date.now() - startTimeRef.current);
    setElapsedMs(finalMs);

    const totalScore = finalResults.reduce((sum, r) => sum + r.verification.score, 0);
    const passedCount = finalResults.filter((r) => r.verification.passed).length;
    const totalFails = finalResults.reduce((sum, r) => sum + r.failedAttempts, 0);

    // Attempt & speed based rewards
    const coinReward = Math.max(0, Math.round(totalScore * 0.4) + (passedCount === 4 && totalFails === 0 ? 50 : 0));
    setEarnedCoins(coinReward);

    if (coinReward > 0 && isAuthenticated && activeCategory) {
      addCoins(
        coinReward,
        `${activeCategory.title} Quick Storm (${totalScore} pts • ${(finalMs / 1000).toFixed(1)}s)`
      );
    }
    if (passedCount > 0) {
      confetti({ particleCount: passedCount * 20, spread: 75, origin: { y: 0.55 } });
    }

    setPhase('summary');

    if (activeRound) {
      const entry: ArenaRoundScoreEntry = {
        alias: isAuthenticated ? currentUser.alias : 'guest_player',
        dept: isAuthenticated ? currentUser.dept : 'SEC',
        batchYear: isAuthenticated ? currentUser.batch_year : 2028,
        score: totalScore,
        maxScore: 400,
        passedCount,
        failedAttempts: totalFails,
        timeTakenMs: finalMs,
        submittedAt: Date.now(),
      };
      const updated = await submitRoundScore(activeRound.roundId, entry);
      setRoundLeaderboard(updated);
    }
  };

  const advanceQuestion = (updatedResults: StormResultItem[]) => {
    if (currentIdx + 1 < questions.length) {
      const nextIdx = currentIdx + 1;
      setCurrentIdx(nextIdx);
      setAnswer(activeCategory?.id === 'bug_fixes' ? questions[nextIdx].codeSnippet || '' : '');
      setShowHint(false);
      setFailedAttempts(0);
      setWrongMcqIndices([]);
      setAttemptFeedback(null);
      setPassedVerdict(null);
    } else {
      finalizeStorm(updatedResults);
    }
  };

  const handleInstantCheck = () => {
    if (!currentQuestion || !activeCategory || passedVerdict) return;

    const verdict = gradeAnswerInstantly({
      category: activeCategory.id,
      question: currentQuestion,
      userAnswer: answer,
      failedAttempts,
    });

    if (verdict.passed) {
      sounds.playCoin();
      setAttemptFeedback(null);
      setPassedVerdict(verdict);
    } else {
      sounds.playClick();
      setFailedAttempts((f) => f + 1);
      if (activeCategory.id === 'mcq' && answer.trim() !== '') {
        const picked = Number(answer.trim());
        if (!Number.isNaN(picked)) {
          setWrongMcqIndices((prev) => (prev.includes(picked) ? prev : [...prev, picked]));
          setAnswer('');
        }
      }
      setAttemptFeedback(verdict);
    }
  };

  const handleMoveNextAfterPass = () => {
    if (!currentQuestion || !passedVerdict) return;
    sounds.playClick();
    const updatedResults: StormResultItem[] = [
      ...results,
      {
        question: currentQuestion,
        userAnswer: answer,
        failedAttempts,
        skipped: false,
        verification: passedVerdict,
      },
    ];
    setResults(updatedResults);
    advanceQuestion(updatedResults);
  };

  const handleSkipQuestion = () => {
    if (!currentQuestion || passedVerdict) return;
    sounds.playClick();
    const updatedResults: StormResultItem[] = [
      ...results,
      {
        question: currentQuestion,
        userAnswer: answer,
        failedAttempts,
        skipped: true,
        verification: {
          passed: false,
          score: 0,
          baseScore: 0,
          penalty: failedAttempts * PENALTY_PER_FAIL,
          feedback: 'Skipped — moved to next challenge.',
          idealHint: currentQuestion.explanation || currentQuestion.hint,
        },
      },
    ];
    setResults(updatedResults);
    advanceQuestion(updatedResults);
  };

  const resetToCategories = () => {
    sounds.playClick();
    setPhase('select');
    setActiveCategory(null);
    setActiveRound(null);
    setResults([]);
    setPassedVerdict(null);
    setAttemptFeedback(null);
    setAnswer('');
    setErrorMsg(null);
  };

  const currentPotential = Math.max(10, 100 - failedAttempts * PENALTY_PER_FAIL);
  const totalScore = results.reduce((sum, r) => sum + r.verification.score, 0);
  const totalFails = results.reduce((sum, r) => sum + r.failedAttempts, 0);
  const passedTotal = results.filter((r) => r.verification.passed).length;

  return (
    <div className="space-y-6 pb-4 max-w-4xl mx-auto">
      {/* Header Card */}
      <NeoWindowCard windowTitle="COMPETITIVE ARENA" windowTag="SHARED ROUNDS" accent="cream">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ffd400] border-2 border-black text-black text-[11px] font-mono-code font-black mb-2">
              <Zap className="w-3.5 h-3.5" />
              QUICK STORM
            </div>
            <h1 className="font-display font-black text-4xl sm:text-5xl text-black uppercase tracking-wide">
              Pick a Track. Beat the Clock.
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!geminiKey && (
              <button
                onClick={() => setShowKeyEditor((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl border-2 border-black shadow-[2px_2px_0_#000] text-[11px] font-mono-code font-black flex items-center gap-1.5 transition-all cursor-pointer bg-[#ff66a3] text-black"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Set Arena Key</span>
              </button>
            )}

            <div className="flex items-center bg-[#f4f4f0] border-2 border-black rounded-xl p-1">
              <button
                onClick={() => {
                  sounds.playClick();
                  setViewMode('storm');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-mono-code font-black transition-all cursor-pointer ${
                  viewMode === 'storm' ? 'bg-black text-white' : 'text-slate-700 hover:text-black'
                }`}
              >
                Quick Storm
              </button>
              <button
                onClick={() => {
                  sounds.playClick();
                  setViewMode('standings');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-mono-code font-black transition-all cursor-pointer flex items-center gap-1 ${
                  viewMode === 'standings' ? 'bg-black text-white' : 'text-slate-700 hover:text-black'
                }`}
              >
                <Medal className="w-3.5 h-3.5" />
                Standings
              </button>
            </div>
          </div>
        </div>

        {squadContextLabel && (
          <div className="mt-3 px-3 py-1.5 rounded-xl bg-[#e0f2fe] border-2 border-black text-[11px] font-mono-code text-black flex items-center justify-between font-bold">
            <span>Squad Warmup: {squadContextLabel}</span>
            <button onClick={() => setSquadContextLabel(null)} className="underline ml-2">
              Clear
            </button>
          </div>
        )}

        {showKeyEditor && !geminiKey && (
          <form onSubmit={handleSaveKey} className="mt-4 pt-3 border-t-2 border-black/15 flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Paste API Key..."
              className="flex-1 px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-mono-code text-black focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-black font-anime font-black text-xs cursor-pointer shrink-0"
            >
              Save Key
            </button>
          </form>
        )}
      </NeoWindowCard>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#ffe4e6] border-2 border-black shadow-[3px_3px_0_#000] text-xs font-mono-code font-bold text-black flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="underline ml-2">
            Dismiss
          </button>
        </div>
      )}

      {viewMode === 'standings' ? (
        <div className="space-y-6">
          <div className="specular-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-black" />
                <h2 className="font-display font-black text-3xl text-black uppercase">Campus Leaderboard</h2>
              </div>
              <span className="text-[11px] font-mono-code font-bold bg-[#f4f4f0] px-2 py-0.5 rounded border border-black text-black">
                Merit Score
              </span>
            </div>

            {topBuilders.length === 0 ? (
              <div className="p-6 text-center text-xs font-mono-code text-slate-700 font-bold">
                Sign in with a verified SEC profile to appear on the campus leaderboard.
              </div>
            ) : (
              <div className="space-y-2">
                {topBuilders.map(({ user, meritScore }, idx) => {
                  const isMe = isAuthenticated && user.id === currentUser.id;
                  return (
                    <div
                      key={user.id}
                      className={`p-3 rounded-xl border-2 border-black flex items-center justify-between ${
                        isMe ? 'bg-[#9eff00] shadow-[3px_3px_0_#000]' : 'bg-[#f4f4f0]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-7 h-7 rounded-lg border-2 border-black flex items-center justify-center font-anime font-black text-xs ${
                            idx === 0
                              ? 'bg-[#ffd400] text-black'
                              : idx === 1
                              ? 'bg-white text-black'
                              : idx === 2
                              ? 'bg-[#ff66a3] text-black'
                              : 'bg-slate-200 text-black'
                          }`}
                        >
                          #{idx + 1}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-anime font-black text-sm text-black">@{user.alias}</span>
                            <span className="text-[10px] font-mono-code font-bold px-1.5 py-0.5 rounded bg-white border border-black text-black">
                              {user.dept} &apos;{String(user.batch_year).slice(-2)}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono-code font-bold text-slate-700 flex items-center gap-2 mt-0.5">
                            <span className="text-emerald-800 flex items-center gap-0.5">
                              <ShieldCheck className="w-3 h-3" /> {user.reliability_score}% Rel
                            </span>
                            <span>•</span>
                            <span className="text-orange-700 flex items-center gap-0.5">
                              <Flame className="w-3 h-3" /> {user.weekly_streak}w Streak
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-anime font-black text-sm text-black">
                          {meritScore.toLocaleString()} PTS
                        </div>
                        <div className="text-[10px] font-mono-code font-bold text-slate-800">
                          🪙 {user.coin_balance.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DepartmentWars />
        </div>
      ) : (
        <>
          {/* 1. 4 TRACK CARDS */}
          {phase === 'select' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {ARENA_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <NeoWindowCard
                    key={cat.id}
                    windowTitle={`TRACK ${cat.num} // ${cat.badge}`}
                    windowTag={cat.metaLabel}
                    accent={cat.accent}
                    actionLabel={`Join Shared ${cat.title} Round →`}
                    onAction={() => startQuickStorm(cat, false)}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-black" />
                      </div>
                      <div>
                        <h2 className="font-display font-black text-3xl sm:text-4xl text-black uppercase">
                          {cat.title}
                        </h2>
                        <p className="text-xs text-black/85 mt-1 leading-relaxed font-semibold">
                          {cat.subtitle}
                        </p>
                      </div>
                    </div>
                  </NeoWindowCard>
                );
              })}
            </div>
          )}

          {/* 2. LOADING SHARED ROUND */}
          {phase === 'loading' && activeCategory && (
            <div className="specular-card rounded-2xl p-10 text-center space-y-3">
              <Loader2 className="w-9 h-9 text-black animate-spin mx-auto" />
              <h2 className="font-display font-black text-3xl text-black uppercase">
                Loading {activeCategory.title} Round...
              </h2>
            </div>
          )}

          {/* 3. ACTIVE TIMED CHALLENGE WITH INSTANT VERIFICATION */}
          {phase === 'playing' && activeCategory && currentQuestion && (
            <NeoWindowCard
              windowTitle={`${activeCategory.title} • Q${currentIdx + 1} / ${questions.length}`}
              windowTag={currentQuestion.difficulty}
              accent="cream"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-black/15">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 font-mono-code font-black text-sm px-3 py-1 rounded-xl border-2 border-black bg-[#9eff00] text-black">
                      <Timer className="w-4 h-4" />
                      <span>{formatStopwatch(elapsedMs)}</span>
                    </div>

                    <div
                      className={`font-mono-code font-black text-xs px-2.5 py-1 rounded-xl border-2 border-black ${
                        failedAttempts > 0 ? 'bg-[#ffe4e6] text-rose-900' : 'bg-[#f4f4f0] text-black'
                      }`}
                    >
                      Worth: {currentPotential} pts
                      {failedAttempts > 0 && ` (-${failedAttempts * PENALTY_PER_FAIL})`}
                    </div>
                  </div>

                  <button
                    onClick={resetToCategories}
                    className="text-[11px] font-mono-code font-bold px-2.5 py-1 rounded-lg bg-[#f4f4f0] border-2 border-black text-black hover:bg-[#ffd400] cursor-pointer"
                  >
                    Quit
                  </button>
                </div>

                {/* 4-Step Progress Bar */}
                <div className="grid grid-cols-4 gap-2">
                  {questions.map((q, idx) => {
                    const res = results[idx];
                    return (
                      <div
                        key={q.id}
                        className={`h-2.5 rounded-full border border-black transition-all ${
                          res
                            ? res.verification.passed
                              ? 'bg-[#4ade80]'
                              : 'bg-[#ff66a3]'
                            : idx === currentIdx
                            ? 'bg-[#ffd400] animate-pulse'
                            : 'bg-[#e5e7eb]'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Question Prompt */}
                <div className="p-4 rounded-xl bg-[#f4f4f0] border-2 border-black space-y-2">
                  <h2 className="font-anime font-black text-lg text-black">
                    {currentQuestion.title}
                  </h2>
                  <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-wrap font-medium">
                    {currentQuestion.prompt}
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowHint((h) => !h)}
                      className="text-[11px] font-mono-code font-black text-indigo-700 hover:underline cursor-pointer"
                    >
                      {showHint ? `Hint: ${currentQuestion.hint}` : 'Show hint'}
                    </button>
                  </div>
                </div>

                {/* Tailored Input per Track */}
                {activeCategory.id === 'mcq' && Array.isArray(currentQuestion.options) && currentQuestion.options.length > 0 ? (
                  <div className="space-y-2.5">
                    <label className="block text-[11px] font-mono-code font-black text-black">
                      Select Option (A – D)
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {currentQuestion.options.map((optText, idx) => {
                        const letter = String.fromCharCode(65 + idx);
                        const isSelected = answer === String(idx);
                        const wasWrong = wrongMcqIndices.includes(idx);
                        return (
                          <button
                            key={letter}
                            type="button"
                            disabled={Boolean(passedVerdict) || wasWrong}
                            onClick={() => {
                              sounds.playClick();
                              setAnswer(String(idx));
                            }}
                            className={`w-full text-left p-3 rounded-xl border-2 border-black flex items-center gap-3 transition-all cursor-pointer disabled:cursor-not-allowed ${
                              passedVerdict && idx === currentQuestion.correctIndex
                                ? 'bg-[#dcfce7] shadow-[3px_3px_0_#000]'
                                : wasWrong
                                ? 'bg-[#ffe4e6] opacity-60 line-through'
                                : isSelected
                                ? 'bg-[#ffd400] shadow-[3px_3px_0_#000] -translate-y-0.5'
                                : 'bg-white hover:bg-[#f4f4f0]'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-lg border-2 border-black flex items-center justify-center font-anime font-black text-xs shrink-0 ${
                                isSelected ? 'bg-black text-white' : 'bg-[#f4f4f0] text-black'
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-black">{optText}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : activeCategory.id === 'krillion' ? (
                  <div className="space-y-2">
                    <div className="px-3 py-2 rounded-xl bg-[#e0f2fe] border-2 border-black text-[11px] font-mono-code font-bold text-black flex items-center gap-2">
                      <Waves className="w-4 h-4 text-sky-700 shrink-0" />
                      <span>
                        Think rare! Obscure valid picks dive deeper &amp; earn higher scores.
                      </span>
                    </div>
                    <input
                      type="text"
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !passedVerdict && answer.trim()) {
                          e.preventDefault();
                          handleInstantCheck();
                        }
                      }}
                      disabled={Boolean(passedVerdict)}
                      placeholder="Type a rare valid answer & press Enter..."
                      className="w-full px-3.5 py-3 rounded-xl bg-white border-2 border-black text-sm font-mono-code font-bold text-black focus:outline-none disabled:bg-slate-100"
                    />
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-mono-code font-black text-black">
                        {activeCategory.id === 'bug_fixes'
                          ? 'Patch the Broken Code'
                          : 'Your Concise Solution (2–3 Sentences)'}
                      </label>
                      {activeCategory.id === 'bug_fixes' && currentQuestion.codeSnippet && !passedVerdict && (
                        <button
                          type="button"
                          onClick={() => setAnswer(currentQuestion.codeSnippet || '')}
                          className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#f4f4f0] border border-black hover:bg-[#ffd400] cursor-pointer"
                        >
                          Reset Snippet
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={activeCategory.id === 'bug_fixes' ? 7 : 5}
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      disabled={Boolean(passedVerdict)}
                      placeholder={
                        activeCategory.id === 'bug_fixes'
                          ? '// Edit & patch the bug directly here...'
                          : 'Write your direct solution covering key bottlenecks & fixes...'
                      }
                      className="w-full p-3.5 rounded-xl bg-white border-2 border-black text-xs sm:text-sm font-mono-code text-black focus:outline-none disabled:bg-slate-100"
                    />
                  </div>
                )}

                {/* Failed Attempt Instant Banner (Limitless Retry) */}
                {attemptFeedback && !passedVerdict && (
                  <div className="p-3 rounded-xl border-2 border-black bg-[#ffe4e6] shadow-[3px_3px_0_#000] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-black">
                      <XCircle className="w-4 h-4 text-rose-700 shrink-0" />
                      <span>{attemptFeedback.feedback}</span>
                    </div>
                    <span className="shrink-0 font-mono-code font-black text-[11px] px-2 py-0.5 rounded bg-black text-white">
                      {failedAttempts} {failedAttempts === 1 ? 'miss' : 'misses'}
                    </span>
                  </div>
                )}

                {/* Passed Banner OR Action Controls */}
                {passedVerdict ? (
                  <div className="p-4 rounded-xl border-2 border-black shadow-[4px_4px_0_#000] space-y-2 bg-[#dcfce7]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-anime font-black text-sm text-black">
                        <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                        <span>PASSED</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {passedVerdict.rarityTier && (
                          <span className="font-mono-code font-black text-[11px] px-2.5 py-0.5 rounded-full bg-[#38bdf8] border-2 border-black text-black">
                            🌊 {passedVerdict.rarityTier}
                          </span>
                        )}
                        <span className="font-mono-code font-black text-xs px-2.5 py-0.5 rounded-full bg-black text-white">
                          +{passedVerdict.score} pts
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-900 font-semibold leading-relaxed">
                      {passedVerdict.feedback}
                    </p>
                    {passedVerdict.idealHint && passedVerdict.idealHint !== passedVerdict.feedback && (
                      <pre className="text-[11px] font-mono-code font-bold text-indigo-900 bg-white/70 border border-black/20 rounded-lg p-2 whitespace-pre-wrap">
                        {passedVerdict.idealHint}
                      </pre>
                    )}

                    <button
                      onClick={handleMoveNextAfterPass}
                      className="unisec-neo-window-btn w-full justify-center"
                    >
                      {currentIdx + 1 < questions.length
                        ? `Next Challenge (${currentIdx + 2}/${questions.length}) →`
                        : 'Finish & See Leaderboard →'}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      onClick={handleInstantCheck}
                      disabled={activeCategory.id === 'mcq' && !answer}
                      className="unisec-neo-window-btn flex-1 justify-center !mt-0 disabled:opacity-60"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {failedAttempts > 0 ? 'Try Again' : 'Submit Answer'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSkipQuestion}
                      className="px-4 py-2.5 rounded-[10px] bg-white hover:bg-[#f4f4f0] border-[3px] border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>Move Next (0 pts)</span>
                    </button>
                  </div>
                )}
              </div>
            </NeoWindowCard>
          )}

          {/* 4. QUICK STORM SUMMARY + LIVE SHARED ROUND LEADERBOARD */}
          {phase === 'summary' && activeCategory && (
            <NeoWindowCard
              windowTitle={`${activeCategory.title} // COMPLETE`}
              windowTag={`${totalScore}/400 PTS • ${(elapsedMs / 1000).toFixed(1)}s`}
              accent="yellow"
            >
              <div className="space-y-5">
                <div className="text-center space-y-2">
                  <Trophy className="w-10 h-10 text-black mx-auto" />
                  <h2 className="font-display font-black text-3xl sm:text-4xl text-black uppercase">
                    {totalScore} / 400 PTS ({passedTotal}/4 Solved)
                  </h2>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono-code font-black">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border-2 border-black text-black">
                      <Clock className="w-3.5 h-3.5" />
                      {(elapsedMs / 1000).toFixed(1)}s
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffe4e6] border-2 border-black text-black">
                      {totalFails} {totalFails === 1 ? 'miss' : 'misses'} (-{totalFails * PENALTY_PER_FAIL} pts)
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black text-white">
                      <Coins className="w-3.5 h-3.5 text-[#ffd400]" />
                      +{earnedCoins} 🪙
                    </span>
                  </div>
                </div>

                {/* Per-Question Breakdown */}
                <div className="space-y-2">
                  {results.map((r, i) => (
                    <div
                      key={r.question.id}
                      className="p-3 rounded-xl bg-white border-2 border-black flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-black truncate">
                          Q{i + 1}: {r.question.title}
                        </div>
                        <div className="text-[11px] text-slate-700 font-semibold truncate">
                          {r.skipped
                            ? `Skipped (${r.failedAttempts} misses)`
                            : `${r.failedAttempts} ${r.failedAttempts === 1 ? 'miss' : 'misses'} • ${r.verification.feedback}`}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-mono-code font-black px-2.5 py-0.5 rounded-full border-2 border-black ${
                          r.verification.passed ? 'bg-[#9eff00] text-black' : 'bg-[#ff66a3] text-black'
                        }`}
                      >
                        {r.verification.passed ? `+${r.verification.score}` : '0'} pts
                      </span>
                    </div>
                  ))}
                </div>

                {/* Live Shared Round Standings */}
                {roundLeaderboard.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-white border-2 border-black space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono-code font-black text-black">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-4 h-4" />
                        Live Shared Round Rankings
                      </span>
                      <span className="text-[10px] text-slate-600">Score • Time</span>
                    </div>
                    <div className="space-y-1.5">
                      {roundLeaderboard.slice(0, 6).map((entry, idx) => {
                        const isMe = isAuthenticated && entry.alias === currentUser.alias;
                        return (
                          <div
                            key={`${entry.alias}_${idx}`}
                            className={`px-3 py-2 rounded-lg border border-black flex items-center justify-between text-xs font-mono-code ${
                              isMe ? 'bg-[#9eff00] font-black' : 'bg-[#f4f4f0] font-bold'
                            }`}
                          >
                            <span>
                              #{idx + 1} @{entry.alias}{' '}
                              <span className="text-[10px] text-slate-700">({entry.dept})</span>
                            </span>
                            <span>
                              {entry.score} pts • {(entry.timeTakenMs / 1000).toFixed(1)}s
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    onClick={() => activeRound && beginRoundQuestions(activeCategory, activeRound)}
                    className="unisec-neo-window-btn !mt-0 justify-center"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retry Same Round
                  </button>
                  <button
                    onClick={() => startQuickStorm(activeCategory, true)}
                    className="py-2.5 px-3 rounded-xl bg-[#1ac2ff] hover:bg-[#9eff00] border-[3px] border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs cursor-pointer"
                  >
                    Generate New Set
                  </button>
                  <button
                    onClick={resetToCategories}
                    className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#f4f4f0] border-[3px] border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs cursor-pointer"
                  >
                    All Tracks
                  </button>
                </div>
              </div>
            </NeoWindowCard>
          )}
        </>
      )}
    </div>
  );
};
