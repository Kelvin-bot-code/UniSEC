export type ArenaStormCategory = 'bug_fixes' | 'krillion' | 'mcq' | 'startup_pitch';

export interface KrillionPoolEntry {
  text: string;
  rarityScore: number; // 60..100
  depthMeters: number; // 400..9900
  tier: string;
}

export interface PitchPillar {
  label: string;
  keywords: string[];
}

export interface StormQuestion {
  id: number;
  title: string;
  prompt: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  hint: string;
  explanation: string;
  // Bug Fixes
  codeSnippet?: string;
  buggyTokens?: string[];
  fixRegexes?: string[];
  solutionCode?: string;
  // Krillion
  answerPool?: KrillionPoolEntry[];
  // MCQ
  options?: string[];
  correctIndex?: number;
  // Startup & Tech Pitch
  rubricPillars?: PitchPillar[];
}

export interface SharedArenaRound {
  roundId: string;
  category: ArenaStormCategory;
  createdAt: number;
  questions: StormQuestion[];
}

export interface StormVerification {
  passed: boolean;
  score: number;
  baseScore: number;
  penalty: number;
  feedback: string;
  idealHint: string;
  rarityTier?: string;
}

export interface ArenaRoundScoreEntry {
  alias: string;
  dept: string;
  batchYear: number;
  score: number;
  maxScore: number;
  passedCount: number;
  failedAttempts: number;
  timeTakenMs: number;
  submittedAt: number;
}

export const PENALTY_PER_FAIL = 15;
const STORAGE_KEY = 'unisec_gemini_api_key';
const SHARED_ROUND_PREFIX = 'unisec_shared_round_v2_';
const SHARED_SCORES_PREFIX = 'unisec_shared_scores_v2_';

export function getSavedGeminiKey(): string {
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (envKey) return envKey;
  try {
    return localStorage.getItem(STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) localStorage.setItem(STORAGE_KEY, clean);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

let cachedWorkingModel: string | null = null;
const inFlightRounds = new Map<string, Promise<SharedArenaRound>>();

async function fetchWithTimeout(
  input: string,
  init: RequestInit | undefined,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveFlashModel(apiKey: string): Promise<string[]> {
  if (cachedWorkingModel) return [cachedWorkingModel, ...FALLBACK_MODELS.filter((m) => m !== cachedWorkingModel)];
  try {
    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      undefined,
      4000
    );
    if (res.ok) {
      const json = await res.json();
      const available = new Set<string>(
        (json?.models || [])
          .filter(
            (m: any) =>
              Array.isArray(m.supportedGenerationMethods) &&
              m.supportedGenerationMethods.includes('generateContent') &&
              typeof m.name === 'string' &&
              m.name.includes('flash') &&
              !m.name.includes('tts') &&
              !m.name.includes('image') &&
              !m.name.includes('transcribe')
          )
          .map((m: any) => m.name.replace(/^models\//, ''))
      );
      const preferredAvailable = FALLBACK_MODELS.filter((m) => available.has(m));
      const extras = Array.from(available).filter(
        (m) => !preferredAvailable.includes(m) && !m.startsWith('gemini-2.5') && !m.includes('hydrogen')
      );
      const combined = [...preferredAvailable, ...extras];
      if (combined.length > 0) {
        return combined.slice(0, 5);
      }
    }
  } catch {
    // fallback to prioritized list
  }
  return FALLBACK_MODELS;
}

function extractJsonText(raw: string): any {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function callGeminiJson(apiKey: string, prompt: string): Promise<any> {
  const candidates = await resolveFlashModel(apiKey);
  let lastError = 'Challenge server is busy. Please try again.';

  for (const model of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.75,
              responseMimeType: 'application/json',
            },
          }),
        },
        14000
      );

      if (res.ok) {
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const text =
          parts.filter((p: any) => !p.thought && typeof p.text === 'string').pop()?.text ||
          parts[0]?.text;
        if (!text) throw new Error('Empty response received.');
        cachedWorkingModel = model;
        return extractJsonText(text);
      }

      const errJson = await res.json().catch(() => ({}));
      lastError = errJson?.error?.message || `HTTP ${res.status} (${model})`;
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new Error(lastError);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        lastError = `Request timed out (${model}).`;
        continue;
      }
      throw err;
    }
  }

  throw new Error(lastError);
}

function buildCategoryPrompt(category: ArenaStormCategory): string {
  const seed = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

  if (category === 'bug_fixes') {
    return `Generate EXACTLY 4 short bug-fix coding challenges (4-9 lines each in Python, JavaScript, SQL, or C++).
Seed: ${seed}
Each item MUST have 1 clear, realistic single-line or expression bug (e.g. off-by-one <= instead of <, wrong comparison, missing return, assignment = instead of ==, wrong SQL join/operator, missing base case).
Return STRICT JSON array of 4 objects:
[
  {
    "id": 1,
    "title": "Short 3-5 word title",
    "prompt": "One concise sentence describing expected output/behavior (max 30 words)",
    "difficulty": "Easy" | "Medium" | "Hard",
    "hint": "8-word nudge",
    "codeSnippet": "multi-line buggy code string without markdown fences",
    "buggyTokens": ["exact buggy substring verbatim from codeSnippet"],
    "fixRegexes": ["JS-compatible regex pattern matching valid fix 1", "alternative valid fix pattern 2"],
    "solutionCode": "clean corrected snippet",
    "explanation": "1 short sentence explaining the fix"
  }
]`;
  }

  if (category === 'krillion') {
    return `Generate EXACTLY 4 Krillion (krillion.to) rarity-trivia dive challenges mixing CS/Tech and World Knowledge.
Seed: ${seed}
Each prompt MUST have 25+ valid short-word answers (never yes/no or single-answer trivia). Include a diverse "answerPool" of 24 to 30 valid answers ranked from very common (rarityScore 62-72, depthMeters 500-950, tier "PLANKTON") -> medium (rarityScore 75-86, depthMeters 2200-4200, tier "CORAL REEF") -> rare (rarityScore 88-95, depthMeters 5600-7900, tier "ABYSSAL") -> obscure (rarityScore 96-100, depthMeters 8800-9900, tier "ONE IN A KRILLION").
Return STRICT JSON array of 4 objects:
[
  {
    "id": 1,
    "title": "Short 2-4 word topic",
    "prompt": "Name a ... (concise prompt, max 16 words)",
    "difficulty": "Easy" | "Medium" | "Hard",
    "hint": "8-word nudge",
    "explanation": "1 sentence highlighting an ultra-rare example",
    "answerPool": [
      { "text": "CommonAnswer", "rarityScore": 64, "depthMeters": 650, "tier": "PLANKTON" },
      { "text": "RareAnswer", "rarityScore": 97, "depthMeters": 9400, "tier": "ONE IN A KRILLION" }
    ]
  }
]`;
  }

  if (category === 'mcq') {
    return `Generate EXACTLY 4 crisp multiple-choice CS & Engineering questions (DSA, OS, DBMS, Networking, OOP, Security, or Output Tracing).
Seed: ${seed}
Each must have EXACTLY 4 concise distinct options (NO "A)"/"B)" prefixes) and an unambiguous "correctIndex" (0, 1, 2, or 3).
Return STRICT JSON array of 4 objects:
[
  {
    "id": 1,
    "title": "Short 3-5 word topic",
    "prompt": "Concise question (max 40 words)",
    "difficulty": "Easy" | "Medium" | "Hard",
    "hint": "8-word nudge",
    "options": ["Option zero", "Option one", "Option two", "Option three"],
    "correctIndex": 1,
    "explanation": "1 short sentence explaining why that option is correct"
  }
]`;
  }

  return `Generate EXACTLY 4 sharp campus/real-world Startup, Product & System Design mini-challenges solvable in 2-3 sentences.
Seed: ${seed}
For each, include 3 "rubricPillars" representing core engineering/product concepts a great answer should mention, with lowercase synonym keywords for instant matching.
Return STRICT JSON array of 4 objects:
[
  {
    "id": 1,
    "title": "Short 3-5 word scenario",
    "prompt": "Concise bottleneck or product challenge (max 38 words)",
    "difficulty": "Easy" | "Medium" | "Hard",
    "hint": "8-word nudge",
    "explanation": "1 short sentence summarizing a winning approach",
    "rubricPillars": [
      { "label": "Caching / Queue", "keywords": ["redis", "cache", "queue", "async", "worker", "batch", "throttle"] },
      { "label": "User Flow", "keywords": ["qr", "notify", "preorder", "pre-order", "slot", "token", "mobile"] },
      { "label": "Revenue / Scale", "keywords": ["fee", "tier", "margin", "commission", "subscription", "index", "shard"] }
    ]
  }
]`;
}

function sanitizeQuestions(rawList: any[], category: ArenaStormCategory): StormQuestion[] {
  return rawList.slice(0, 4).map((q: any, idx: number) => {
    const safeRegexes = Array.isArray(q.fixRegexes)
      ? q.fixRegexes.filter((pattern: any) => {
          if (typeof pattern !== 'string' || !pattern.trim()) return false;
          try {
            new RegExp(pattern, 'i');
            return true;
          } catch {
            return false;
          }
        })
      : undefined;

    return {
      id: idx + 1,
      title: String(q.title || `Challenge #${idx + 1}`),
      prompt: String(q.prompt || ''),
      difficulty: q.difficulty === 'Hard' || q.difficulty === 'Medium' ? q.difficulty : 'Easy',
      hint: String(q.hint || 'Focus on the key constraint.'),
      explanation: String(q.explanation || q.hint || 'Great job.'),
      codeSnippet:
        category === 'bug_fixes' && typeof q.codeSnippet === 'string'
          ? q.codeSnippet.replace(/^```\w*\s*/i, '').replace(/```\s*$/i, '').trim()
          : undefined,
      buggyTokens:
        category === 'bug_fixes' && Array.isArray(q.buggyTokens)
          ? q.buggyTokens.map((t: any) => String(t)).filter(Boolean)
          : undefined,
      fixRegexes: category === 'bug_fixes' ? safeRegexes : undefined,
      solutionCode:
        category === 'bug_fixes' && typeof q.solutionCode === 'string'
          ? q.solutionCode.replace(/^```\w*\s*/i, '').replace(/```\s*$/i, '').trim()
          : undefined,
      answerPool:
        category === 'krillion' && Array.isArray(q.answerPool)
          ? q.answerPool
              .filter((item: any) => item && typeof item.text === 'string' && item.text.trim())
              .map((item: any) => ({
                text: item.text.trim(),
                rarityScore: Math.max(60, Math.min(100, Math.round(Number(item.rarityScore || 75)))),
                depthMeters: Math.max(300, Math.round(Number(item.depthMeters || 1500))),
                tier: String(item.tier || 'CORAL REEF'),
              }))
          : undefined,
      options:
        category === 'mcq' && Array.isArray(q.options) && q.options.length >= 2
          ? q.options.slice(0, 4).map((opt: any) => String(opt).replace(/^[A-Da-d][).:\-]\s*/, '').trim())
          : undefined,
      correctIndex:
        category === 'mcq' ? Math.max(0, Math.min(3, Math.round(Number(q.correctIndex ?? 0)))) : undefined,
      rubricPillars:
        category === 'startup_pitch' && Array.isArray(q.rubricPillars)
          ? q.rubricPillars
              .filter((p: any) => p && p.label && Array.isArray(p.keywords))
              .slice(0, 3)
              .map((p: any) => ({
                label: String(p.label),
                keywords: p.keywords.map((k: any) => String(k).toLowerCase()).filter(Boolean),
              }))
          : undefined,
    };
  });
}

async function readSharedRoundFromCache(category: ArenaStormCategory): Promise<SharedArenaRound | null> {
  try {
    const res = await fetchWithTimeout(`/api/arena/round?category=${encodeURIComponent(category)}`, undefined, 2500);
    if (res.ok) {
      const json = await res.json();
      if (json?.round?.questions?.length === 4) {
        try {
          localStorage.setItem(SHARED_ROUND_PREFIX + category, JSON.stringify(json.round));
        } catch {
          // ignore
        }
        return json.round as SharedArenaRound;
      }
    }
  } catch {
    // fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(SHARED_ROUND_PREFIX + category);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.questions?.length === 4 && Date.now() - Number(parsed.createdAt || 0) < 1000 * 60 * 60 * 6) {
        return parsed as SharedArenaRound;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

async function persistSharedRound(round: SharedArenaRound, force: boolean): Promise<SharedArenaRound> {
  try {
    const res = await fetchWithTimeout(
      '/api/arena/round',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: round.category, round, force }),
      },
      2500
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.round?.questions?.length === 4) {
        try {
          localStorage.setItem(SHARED_ROUND_PREFIX + round.category, JSON.stringify(json.round));
        } catch {
          // ignore
        }
        return json.round as SharedArenaRound;
      }
    }
  } catch {
    // static fallback
  }

  try {
    localStorage.setItem(SHARED_ROUND_PREFIX + round.category, JSON.stringify(round));
  } catch {
    // ignore
  }
  return round;
}

/**
 * Loads the shared campus round for a track (same questions for everyone on the site),
 * calling Gemini ONCE only if no shared round exists yet or `forceRefresh` is requested.
 */
export async function fetchOrCreateSharedRound(
  apiKey: string,
  category: ArenaStormCategory,
  forceRefresh = false
): Promise<{ round: SharedArenaRound; fromCache: boolean }> {
  if (!forceRefresh) {
    const existing = await readSharedRoundFromCache(category);
    if (existing) {
      return { round: existing, fromCache: true };
    }
  }

  const key = `${category}:${forceRefresh ? 'refresh' : 'shared'}`;
  const existingFlight = inFlightRounds.get(key);
  if (existingFlight) {
    const round = await existingFlight;
    return { round, fromCache: false };
  }

  const job = (async () => {
    const parsed = await callGeminiJson(apiKey, buildCategoryPrompt(category));
    if (!Array.isArray(parsed) || parsed.length < 4) {
      throw new Error('Could not load challenges right now. Please try again.');
    }

    const round: SharedArenaRound = {
      roundId: `${category}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category,
      createdAt: Date.now(),
      questions: sanitizeQuestions(parsed, category),
    };

    return persistSharedRound(round, forceRefresh);
  })();

  inFlightRounds.set(key, job);
  try {
    const round = await job;
    return { round, fromCache: false };
  } finally {
    inFlightRounds.delete(key);
  }
}

function normalizeCode(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function normalizeTerm(s: string): string {
  return s
    .toLowerCase()
    .replace(/['"`.,!?()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

/**
 * 0ms instant local verification for limitless retries without Gemini latency or 429/503 errors.
 */
export function gradeAnswerInstantly(params: {
  category: ArenaStormCategory;
  question: StormQuestion;
  userAnswer: string;
  failedAttempts: number;
}): StormVerification {
  const { category, question, userAnswer, failedAttempts } = params;
  const trimmed = userAnswer.trim();
  const nextPenaltyIfFail = (failedAttempts + 1) * PENALTY_PER_FAIL;

  if (!trimmed) {
    return {
      passed: false,
      score: 0,
      baseScore: 0,
      penalty: nextPenaltyIfFail,
      feedback: `Enter an answer before submitting (-${PENALTY_PER_FAIL} pts).`,
      idealHint: question.hint,
    };
  }

  if (category === 'mcq') {
    const selectedIdx = Number(trimmed);
    const isCorrect = !Number.isNaN(selectedIdx) && selectedIdx === question.correctIndex;
    if (isCorrect) {
      const penalty = failedAttempts * PENALTY_PER_FAIL;
      const score = Math.max(10, 100 - penalty);
      return {
        passed: true,
        score,
        baseScore: 100,
        penalty,
        feedback: question.explanation,
        idealHint: question.explanation,
      };
    }
    return {
      passed: false,
      score: 0,
      baseScore: 100,
      penalty: nextPenaltyIfFail,
      feedback: `Incorrect choice (-${PENALTY_PER_FAIL} pts). Try another option or Move Next.`,
      idealHint: question.hint,
    };
  }

  if (category === 'krillion') {
    const cleanInput = normalizeTerm(trimmed);
    const pool = question.answerPool || [];
    const match = pool.find((entry) => {
      const target = normalizeTerm(entry.text);
      if (target === cleanInput) return true;
      if (target.length >= 5 && cleanInput.length >= 5 && levenshtein(target, cleanInput) <= 1) {
        return true;
      }
      return false;
    });

    if (match) {
      const penalty = failedAttempts * PENALTY_PER_FAIL;
      const score = Math.max(10, match.rarityScore - penalty);
      return {
        passed: true,
        score,
        baseScore: match.rarityScore,
        penalty,
        feedback: `Matched "${match.text}" (${question.explanation})`,
        idealHint: question.explanation,
        rarityTier: `${match.tier} • ${match.depthMeters.toLocaleString()}m Deep`,
      };
    }

    return {
      passed: false,
      score: 0,
      baseScore: 100,
      penalty: nextPenaltyIfFail,
      feedback: `"${trimmed}" missed the dive pool (-${PENALTY_PER_FAIL} pts). Try another valid pick or Move Next.`,
      idealHint: question.hint,
    };
  }

  if (category === 'bug_fixes') {
    const origNorm = normalizeCode(question.codeSnippet || '');
    const userNorm = normalizeCode(trimmed);

    if (userNorm === origNorm || trimmed.length < Math.max(8, (question.codeSnippet?.length || 16) * 0.35)) {
      return {
        passed: false,
        score: 0,
        baseScore: 100,
        penalty: nextPenaltyIfFail,
        feedback: `Snippet wasn't patched yet (-${PENALTY_PER_FAIL} pts). Spot the bug and update the code!`,
        idealHint: question.hint,
      };
    }

    const buggyStillPresent = (question.buggyTokens || []).some((tok) => {
      const normTok = normalizeCode(tok);
      return normTok.length >= 3 && userNorm.includes(normTok);
    });

    const regexMatched =
      !question.fixRegexes ||
      question.fixRegexes.length === 0 ||
      question.fixRegexes.some((pattern) => {
        try {
          return new RegExp(pattern, 'im').test(trimmed) || new RegExp(pattern, 'i').test(userNorm);
        } catch {
          return false;
        }
      });

    if (!buggyStillPresent && regexMatched) {
      const penalty = failedAttempts * PENALTY_PER_FAIL;
      const score = Math.max(10, 100 - penalty);
      return {
        passed: true,
        score,
        baseScore: 100,
        penalty,
        feedback: question.explanation,
        idealHint: question.solutionCode || question.explanation,
      };
    }

    return {
      passed: false,
      score: 0,
      baseScore: 100,
      penalty: nextPenaltyIfFail,
      feedback: buggyStillPresent
        ? `Buggy expression is still present (-${PENALTY_PER_FAIL} pts). Fix it or Move Next.`
        : `Fix doesn't cover the edge condition yet (-${PENALTY_PER_FAIL} pts). Try again or Move Next.`,
      idealHint: question.hint,
    };
  }

  // startup_pitch local rubric pillar matching
  const lower = normalizeTerm(trimmed);
  const words = lower.split(' ').filter(Boolean);
  const pillars = question.rubricPillars || [];
  const hitPillars = pillars.filter((p) => p.keywords.some((kw) => lower.includes(kw.toLowerCase())));
  const missingPillars = pillars.filter((p) => !p.keywords.some((kw) => lower.includes(kw.toLowerCase())));
  const needed = Math.min(2, Math.max(1, pillars.length));

  if (words.length >= 4 && (pillars.length === 0 || hitPillars.length >= needed)) {
    const baseScore = hitPillars.length >= 3 || pillars.length === 0 ? 100 : 85;
    const penalty = failedAttempts * PENALTY_PER_FAIL;
    const score = Math.max(10, baseScore - penalty);
    return {
      passed: true,
      score,
      baseScore,
      penalty,
      feedback: `${hitPillars.length}/${Math.max(1, pillars.length)} core pillars covered. ${question.explanation}`,
      idealHint: question.explanation,
    };
  }

  return {
    passed: false,
    score: 0,
    baseScore: 100,
    penalty: nextPenaltyIfFail,
    feedback:
      words.length < 4
        ? `Too brief (-${PENALTY_PER_FAIL} pts). Write a 2-sentence solution.`
        : `Cover ${missingPillars.map((m) => m.label).join(' / ')} (-${PENALTY_PER_FAIL} pts). Refine & retry!`,
    idealHint: question.hint,
  };
}

export async function fetchRoundScores(roundId: string): Promise<ArenaRoundScoreEntry[]> {
  try {
    const res = await fetchWithTimeout(`/api/arena/scores?roundId=${encodeURIComponent(roundId)}`, undefined, 2500);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.scores)) {
        try {
          localStorage.setItem(SHARED_SCORES_PREFIX + roundId, JSON.stringify(json.scores));
        } catch {
          // ignore
        }
        return json.scores;
      }
    }
  } catch {
    // static fallback
  }

  try {
    const raw = localStorage.getItem(SHARED_SCORES_PREFIX + roundId);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export async function submitRoundScore(
  roundId: string,
  entry: ArenaRoundScoreEntry
): Promise<ArenaRoundScoreEntry[]> {
  try {
    const res = await fetchWithTimeout(
      '/api/arena/scores',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundId, entry }),
      },
      2500
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.scores)) {
        try {
          localStorage.setItem(SHARED_SCORES_PREFIX + roundId, JSON.stringify(json.scores));
        } catch {
          // ignore
        }
        return json.scores;
      }
    }
  } catch {
    // static fallback
  }

  const list = await fetchRoundScores(roundId);
  const idx = list.findIndex((x) => x.alias === entry.alias);
  if (idx >= 0) {
    const prev = list[idx];
    if (entry.score > prev.score || (entry.score === prev.score && entry.timeTakenMs < prev.timeTakenMs)) {
      list[idx] = entry;
    }
  } else {
    list.push(entry);
  }
  list.sort((a, b) => b.score - a.score || a.timeTakenMs - b.timeTakenMs);
  const top = list.slice(0, 50);
  try {
    localStorage.setItem(SHARED_SCORES_PREFIX + roundId, JSON.stringify(top));
  } catch {
    // ignore
  }
  return top;
}
