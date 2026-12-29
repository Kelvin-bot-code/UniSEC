import { UserProfile, RawStudentEntry, Department } from '../types';

let cachedRaw: RawStudentEntry[] | null = null;
let cachedProfiles: UserProfile[] | null = null;

/**
 * Normalizes text for casefree, punctuation-free comparison.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits text into tokens.
 */
export function getTokens(text: string): string[] {
  return normalizeText(text)
    .split(' ')
    .filter(w => w.length > 0);
}

/**
 * Calculates Levenshtein distance between two strings.
 */
function levenshteinDistance(s1: string, s2: string): number {
  if (s1.length > s2.length) {
    const temp = s1;
    s1 = s2;
    s2 = temp;
  }
  let distances: number[] = Array.from({ length: s1.length + 1 }, (_, i) => i);
  for (let i2 = 0; i2 < s2.length; i2++) {
    const distances_ = [i2 + 1];
    for (let i1 = 0; i1 < s1.length; i1++) {
      if (s1[i1] === s2[i2]) {
        distances_.push(distances[i1]);
      } else {
        distances_.push(1 + Math.min(distances[i1], distances[i1 + 1], distances_[distances_.length - 1]));
      }
    }
    distances = distances_;
  }
  return distances[distances.length - 1];
}

/**
 * Converts a lean student entry (reg_no, name, dept, year) into a full UserProfile.
 */
export function entryToUserProfile(entry: RawStudentEntry): UserProfile {
  const reg = entry.reg_no;
  const joinedYr = parseInt(reg.slice(4, 6), 10) || 24;
  const gradYear = 2000 + joinedYr + 4;
  const rollNum = parseInt(reg.slice(8), 10) || 1;

  let section = 'A';
  if (rollNum > 1000) section = 'LE';
  else if (rollNum <= 65) section = 'A';
  else if (rollNum <= 130) section = 'B';
  else if (rollNum <= 195) section = 'C';
  else section = 'D';

  // Generate clean alias
  const clean = entry.name.replace(/[^a-zA-Z0-9\s]/g, '').toLowerCase().trim();
  const tokens = clean.split(/\s+/).filter(Boolean);
  const aliasBase = tokens.length > 1 ? `${tokens[0]}_${tokens[tokens.length - 1]}` : (tokens[0] || `sec_${reg.slice(-4)}`);
  const alias = aliasBase.slice(0, 20);

  return {
    id: `sec-${reg}`,
    reg_no: reg,
    legal_name: entry.name,
    alias,
    dept: entry.dept,
    batch_year: gradYear,
    section,
    role: 'student',
    credit_limit: 1000.0,
    credit_used: 0.0,
    credit_status: 'good_standing',
    is_verified: true,
    vouch_tokens_available: 3,
    reliability_score: 100.0,
    coin_balance: 200,
    weekly_streak: 1,
    qr_passport_salt: `salt-${reg.slice(-6)}`,
    skills: ['Student', entry.dept],
    interests: ['Campus', 'Mindsets'],
    pinned_badges: ['icebreaker'],
    created_at: '2026-11-20T00:00:00.000Z'
  };
}

/**
 * Lazily loads the raw lean student records (reg_no, name, dept, year, ref_no).
 */
export async function getRawStudentDirectory(): Promise<RawStudentEntry[]> {
  if (cachedRaw) return cachedRaw;

  try {
    const data = await import('../data/realStudents.json');
    cachedRaw = (data.default || data) as RawStudentEntry[];
    return cachedRaw;
  } catch (err) {
    console.error('Failed to load real student directory:', err);
    return [];
  }
}

/**
 * Lazily loads the directory mapped to full UserProfile instances.
 */
export async function getRealStudentDirectory(): Promise<UserProfile[]> {
  if (cachedProfiles) return cachedProfiles;
  const raw = await getRawStudentDirectory();
  cachedProfiles = raw.map(entryToUserProfile);
  return cachedProfiles;
}

/**
 * Searches the directory for a matching student by 12-digit Reg No, Ref No, or alias.
 */
export async function lookupRealStudent(identifier: string): Promise<UserProfile | null> {
  const clean = identifier.trim().toLowerCase();
  const rawList = await getRawStudentDirectory();

  const found = rawList.find(s => 
    s.reg_no.toLowerCase() === clean || 
    (s.ref_no && s.ref_no.toLowerCase() === clean) ||
    s.reg_no.slice(-6) === clean ||
    normalizeText(s.name) === clean
  );

  return found ? entryToUserProfile(found) : null;
}

export interface VerificationResult {
  success: boolean;
  student: RawStudentEntry | null;
  profile: UserProfile | null;
  confidence: number;
  matchMethod: string;
  message: string;
}

/**
 * Quick ID Card Barcode & Name Verification:
 * - Scans barcode payloads containing Reference Numbers (not Reg No) or Names
 * - Case-free matching
 * - Tolerant to mini differences (extra spaces, initials placed first vs last, dots, punctuation, minor spelling slips)
 * - Zero false-rejections for students
 */
export async function verifyStudentFromIDCard(scannedText: string): Promise<VerificationResult> {
  const rawInput = scannedText.trim();
  if (!rawInput) {
    return {
      success: false,
      student: null,
      profile: null,
      confidence: 0,
      matchMethod: 'none',
      message: 'Please provide ID card barcode code or student name.'
    };
  }

  const rawList = await getRawStudentDirectory();
  const normInput = normalizeText(rawInput);
  const inputTokens = getTokens(rawInput);

  // 1. Direct Check: 12-digit University Register Number in scanned string
  const regMatch = rawInput.match(/2122\d{8}/);
  if (regMatch) {
    const found = rawList.find(s => s.reg_no === regMatch[0]);
    if (found) {
      return {
        success: true,
        student: found,
        profile: entryToUserProfile(found),
        confidence: 1.0,
        matchMethod: 'reg_no_exact',
        message: `Verified by University Register Number: ${found.reg_no}`
      };
    }
  }

  // 2. Direct Check: ID Card Roll No / Reference Number (e.g. 25016667, 24013639)
  for (const s of rawList) {
    if (s.ref_no && s.ref_no.length >= 6 && rawInput.includes(s.ref_no)) {
      return {
        success: true,
        student: s,
        profile: entryToUserProfile(s),
        confidence: 1.0,
        matchMethod: 'id_card_ref_no',
        message: `Verified by College ID Card Barcode (Ref: ${s.ref_no})`
      };
    }
  }

  // 3. Name-Based Verification (Casefree & Mini-Difference Tolerant)
  // Strip common barcode labels and markers (e.g. REF, SEC, APP, ID, CARD, numbers)
  const ignoreWords = new Set(['ref', 'sec', 'app', 'id', 'card', 'saveetha', 'autonomous', 'engineering', 'college', 'term', 'odd', 'even', 'regular', 'lateral', 'student', 'ug', 'pg']);
  const nameTokens = inputTokens.filter(w => !ignoreWords.has(w) && !/^\d+$/.test(w));
  const candidateName = nameTokens.join(' ');

  let bestCandidate: RawStudentEntry | null = null;
  let bestScore = 0.0;
  let bestMethod = '';

  for (const s of rawList) {
    const sNorm = normalizeText(s.name);
    const sTokens = getTokens(s.name);

    // A. Exact case-free match
    if (sNorm === normInput || sNorm === candidateName) {
      return {
        success: true,
        student: s,
        profile: entryToUserProfile(s),
        confidence: 1.0,
        matchMethod: 'name_exact_casefree',
        message: `Verified: ${s.name} (${s.dept} • Year ${s.year})`
      };
    }

    // B. Scanned barcode payload contains student's full name
    if (normInput.includes(sNorm) || (sNorm.length > 4 && rawInput.toLowerCase().includes(sNorm))) {
      return {
        success: true,
        student: s,
        profile: entryToUserProfile(s),
        confidence: 0.99,
        matchMethod: 'barcode_payload_name',
        message: `Verified from ID barcode: ${s.name} (${s.dept} • Year ${s.year})`
      };
    }

    // C. Word-order independent match (e.g. "Kavin S" == "S Kavin" == "S. Kavin")
    if (sTokens.length === nameTokens.length && sTokens.slice().sort().join(' ') === nameTokens.slice().sort().join(' ')) {
      return {
        success: true,
        student: s,
        profile: entryToUserProfile(s),
        confidence: 0.98,
        matchMethod: 'name_word_order_flexible',
        message: `Verified: ${s.name} (${s.dept} • Year ${s.year})`
      };
    }

    // D. Core words match with optional initial (e.g. "Amarnath S" vs "Amarnath", "Jeevan ." vs "Jeevan")
    const sCore = sTokens.filter(w => w.length > 1);
    const nCore = nameTokens.filter(w => w.length > 1);
    if (sCore.length > 0 && nCore.length > 0 && sCore.join(' ') === nCore.join(' ')) {
      if (0.95 > bestScore) {
        bestScore = 0.95;
        bestCandidate = s;
        bestMethod = 'core_name_match';
      }
    }

    // E. Core tokens subset in candidate (e.g. barcode payload "25016667 SHAHINA A")
    if (sCore.length >= 1 && sCore.every(w => nameTokens.includes(w))) {
      const score = 0.90 + (sCore.length / Math.max(nameTokens.length, 1)) * 0.05;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = s;
        bestMethod = 'core_tokens_identified';
      }
    }

    // F. Fuzzy Levenshtein Distance for minor character typos / spelling slips
    if (candidateName.length >= 4 && sNorm.length >= 4) {
      const dist = levenshteinDistance(sNorm, candidateName);
      const maxLen = Math.max(sNorm.length, candidateName.length);
      const sim = 1.0 - (dist / maxLen);
      if (sim > bestScore) {
        bestScore = sim;
        bestCandidate = s;
        bestMethod = `fuzzy_similarity_${Math.round(sim * 100)}`;
      }
    }
  }

  // Accept fuzzy match if score is 75%+ (never reject for minor spelling or trailing initial slips)
  if (bestCandidate && bestScore >= 0.75) {
    return {
      success: true,
      student: bestCandidate,
      profile: entryToUserProfile(bestCandidate),
      confidence: bestScore,
      matchMethod: bestMethod,
      message: `Verified: ${bestCandidate.name} (${bestCandidate.dept} • Year ${bestCandidate.year})`
    };
  }

  return {
    success: false,
    student: null,
    profile: null,
    confidence: bestScore,
    matchMethod: 'none',
    message: 'Could not match student name on ID card. Check the spelling or enter your 12-digit Reg No.'
  };
}

/**
 * Searches students by query (for admin search or classmate discovery).
 */
export async function searchRealStudents(query: string, limit: number = 20): Promise<UserProfile[]> {
  if (!query.trim()) return [];
  const clean = query.trim().toLowerCase();
  const normQuery = normalizeText(query);
  const tokens = normQuery.split(' ').filter(Boolean);
  const rawList = await getRawStudentDirectory();

  const matches = rawList.filter(s => {
    const sNorm = normalizeText(s.name);
    if (
      s.name.toLowerCase().includes(clean) ||
      s.reg_no.toLowerCase().includes(clean) ||
      (s.ref_no && s.ref_no.toLowerCase().includes(clean)) ||
      s.dept.toLowerCase() === clean
    ) {
      return true;
    }
    if (tokens.length >= 2) {
      return tokens.every(tok => sNorm.includes(tok));
    }
    return false;
  });

  return matches.slice(0, limit).map(entryToUserProfile);
}
