import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  UserProfile, 
  Community, 
  SubCommunityRequest,
  Thread, 
  SquadMember, 
  SquadChatMessage,
  ClassmateMatch, 
  DirectMessage, 
  BingoSquare, 
  CampusFriend,
  CoinTransaction, 
  DepartmentWarRank,
  AvatarCosmetic,
  IntentType,
  BadgeType,
  CreditTransaction,
  CreditStatus,
  Department,
  CampusBounty,
  BountySubmission
} from '../types';
import { unisecApi } from '../services/unisecApi';
import { supabase, isLiveSupabaseConfigured } from '../lib/supabase';
import { lookupRealStudent, verifyStudentFromIDCard } from '../lib/studentDirectory';

interface UniContextType {
  currentUser: UserProfile;
  isAuthenticated: boolean;
  isAuthReady: boolean;
  allUsers: UserProfile[];
  communities: Community[];
  subCommunityRequests: SubCommunityRequest[];
  threads: Thread[];
  squadMembers: Record<string, SquadMember[]>;
  squadMessages: Record<string, SquadChatMessage[]>;
  activeMatch: ClassmateMatch | null;
  matchMessages: DirectMessage[];
  bingoSquares: BingoSquare[];
  campusFriends: CampusFriend[];
  coinHistory: CoinTransaction[];
  departmentRanks: DepartmentWarRank[];
  cosmetics: AvatarCosmetic[];
  creditTransactions: CreditTransaction[];
  bounties: CampusBounty[];
  bountySubmissions: BountySubmission[];

  // Actions
  signIn: (identifier: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signUp: (params: { email: string; password: string; regNo: string; legalName: string; alias: string }) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  vouchForPeer: (targetAlias: string) => { success: boolean; message: string };
  requestSubCommunity: (data: { title: string; departmentOrClub: string; reason: string }) => void;
  createThread: (data: { communityId: string; title: string; content: string; intentType: IntentType; totalSlots: number; deadline: string; skillTags: string[] }) => Promise<{ success: boolean; message?: string }>;
  applyToSquad: (threadId: string, pitch: string) => boolean;
  acceptSquadApplicant: (threadId: string, memberId: string) => void;
  lockSquad: (threadId: string) => void;
  submitSquadAttendance: (threadId: string, memberId: string, didShowUp: boolean) => void;
  sendSquadMessage: (threadId: string, content: string) => void;
  submitIcebreakerAnswer: (answer: string) => void;
  requestCohortMatch: () => Promise<{ success: boolean; message: string }>;
  proposeClassmateNameReveal: () => void;
  sendDirectMessage: (content: string) => void;
  scanBingoQR: (qrData: string, gridIndex: number) => Promise<{ success: boolean; message: string }>;
  addCoins: (amount: number, description: string) => void;
  deductCoins: (amount: number, description: string) => boolean;
  buyAndEquipCosmetic: (cosmetic: AvatarCosmetic) => boolean;
  togglePinBadge: (badge: BadgeType) => void;
  drawCreditLine: (amount: number, purpose: string, dueDays?: number) => { success: boolean; message: string };
  repayCreditLine: (amount: number) => { success: boolean; message: string };
  recalculateMeritCredit: () => Promise<{ success: boolean; message: string }>;
  adminAdjustCredit: (targetUserId: string, newLimit: number, reason: string) => { success: boolean; message: string };
  adminApproveSubCommunity: (requestId: string) => void;
  submitBountyEntry: (params: {
    bountyId: string;
    projectTitle: string;
    summary: string;
    demoUrl: string;
    squadThreadId?: string | null;
    squadTitle?: string | null;
  }) => Promise<{ success: boolean; message: string }>;
  upvoteBountyEntry: (submissionId: string) => Promise<{ success: boolean; message: string }>;
}

const GUEST_USER: UserProfile = {
  id: 'guest',
  reg_no: '',
  legal_name: 'Guest Visitor',
  alias: 'guest_sec',
  dept: 'GEN',
  batch_year: 2028,
  section: 'A',
  role: 'student',
  credit_limit: 0,
  credit_used: 0,
  credit_status: 'good_standing',
  is_verified: false,
  vouch_tokens_available: 0,
  reliability_score: 100.0,
  coin_balance: 0,
  weekly_streak: 0,
  qr_passport_salt: 'unverified-guest',
  avatar_color: '#64748b',
  equipped_jacket: '#1e293b',
  equipped_hair: '#6366f1',
  bio: 'Verify with your Saveetha ID card or Register Number to unlock UniSEC.',
  skills: [],
  interests: [],
  pinned_badges: [],
  created_at: new Date().toISOString(),
};

const DEFAULT_COMMUNITIES: Community[] = [
  { id: 'hackathons-buildathons', slug: 'hackathons-buildathons', title: 'Hackathons & Buildathons', description: 'Sprint teams, ideation, and builder squads.', icon: 'Rocket', is_official: true },
  { id: 'side-projects-startups', slug: 'side-projects-startups', title: 'Side Projects & Startups', description: 'Find co-founders, designers, and early campus adopters.', icon: 'Briefcase', is_official: true },
  { id: 'tech-ai-gaming', slug: 'tech-ai-gaming', title: 'Tech, AI & Gaming', description: 'Deep learning discussions, open-source, and e-sports.', icon: 'Cpu', is_official: true },
  { id: 'study-exam-sprints', slug: 'study-exam-sprints', title: 'Study & Exam Sprints', description: 'Last-minute semester prep, notes, and focus groups.', icon: 'BookOpen', is_official: true },
  { id: 'rides-campus-events', slug: 'rides-campus-events', title: 'Rides & Campus Events', description: 'Split cabs, airport shuttles, and concert travel.', icon: 'Car', is_official: true },
];

const INITIAL_BINGO: BingoSquare[] = [
  { id: 0, prompt: "Scan a classmate you've never spoken to", is_completed: false },
  { id: 1, prompt: "Scan someone from a different department", is_completed: false },
  { id: 2, prompt: "Scan someone in the central library", is_completed: false },
  { id: 3, prompt: "Scan someone wearing university lab coat", is_completed: false },
  { id: 4, prompt: "FREE SQUARE (Verified SEC Student)", is_completed: true, scanned_friend_alias: 'SEC Enclave', completed_at: 'Active' },
  { id: 5, prompt: "Scan someone building a hardware project", is_completed: false },
  { id: 6, prompt: "Scan someone at the main canteen between 1-2 PM", is_completed: false },
  { id: 7, prompt: "Scan a hackathon squad leader", is_completed: false },
  { id: 8, prompt: "Scan a classmate who commutes > 15 km", is_completed: false },
];

const DEFAULT_COSMETICS: AvatarCosmetic[] = [
  { id: 'cos-color-cyan', type: 'color', name: 'Cyber Cyan Hue', value: '#38bdf8', price: 0, preview: '🎨 Cyan', isUnlocked: true },
  { id: 'cos-color-rose', type: 'color', name: 'Anime Blossom Rose', value: '#f43f5e', price: 100, preview: '🌸 Rose', isUnlocked: false },
  { id: 'cos-color-emerald', type: 'color', name: 'Matrix Emerald', value: '#10b981', price: 150, preview: '⚡ Emerald', isUnlocked: false },
  { id: 'cos-jacket-slate', type: 'jacket', name: 'Campus Tech Hoodie', value: '#1e293b', price: 0, preview: '🧥 Slate', isUnlocked: true },
  { id: 'cos-jacket-cyber', type: 'jacket', name: 'Neon Hacker Bomber', value: '#4338ca', price: 200, preview: '👾 Indigo', isUnlocked: false },
  { id: 'cos-hair-indigo', type: 'hair', name: 'Protagonist Spike', value: '#6366f1', price: 0, preview: '⚡ Violet', isUnlocked: true },
  { id: 'cos-hair-gold', type: 'hair', name: 'Super Saiyan Gold', value: '#eab308', price: 250, preview: '✨ Gold', isUnlocked: false },
];

const DEPT_FULL_NAMES: Record<Department, string> = {
  CSE: 'Computer Science & Eng',
  ECE: 'Electronics & Comm',
  CYBER: 'Cyber Security',
  IOT: 'Internet of Things',
  AIML: 'AI & Machine Learning',
  MECH: 'Mechanical Engineering',
  EEE: 'Electrical & Electronics',
  IT: 'Information Technology',
  BME: 'Biomedical Engineering',
  AIDS: 'AI & Data Science',
  CIVIL: 'Civil Engineering',
  CHEM: 'Chemical Engineering',
  AGRI: 'Agricultural Engineering',
  EIE: 'Electronics & Instrumentation',
  MDE: 'Medical Electronics',
  GEN: 'Saveetha General',
};

const UniContext = createContext<UniContextType | null>(null);
const STORAGE_KEY = 'unisec_state_v4';

const safeReadStorage = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const UniProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => safeReadStorage('user', GUEST_USER));
  const [allUsers, setAllUsers] = useState<UserProfile[]>(() => safeReadStorage('all_users', []));
  const [communities, setCommunities] = useState<Community[]>(DEFAULT_COMMUNITIES);
  const [subCommunityRequests, setSubCommunityRequests] = useState<SubCommunityRequest[]>(() => safeReadStorage('sub_requests', []));
  const [threads, setThreads] = useState<Thread[]>(() => safeReadStorage('threads', []));
  const [squadMembers, setSquadMembers] = useState<Record<string, SquadMember[]>>(() => safeReadStorage('squad_members', {}));
  const [squadMessages, setSquadMessages] = useState<Record<string, SquadChatMessage[]>>(() => safeReadStorage('squad_messages', {}));
  const [activeMatch, setActiveMatch] = useState<ClassmateMatch | null>(() => safeReadStorage('active_match', null));
  const [matchMessages, setMatchMessages] = useState<DirectMessage[]>(() => safeReadStorage('match_messages', []));
  const [bingoSquares, setBingoSquares] = useState<BingoSquare[]>(() => safeReadStorage('bingo', INITIAL_BINGO));
  const [campusFriends, setCampusFriends] = useState<CampusFriend[]>(() => safeReadStorage('friends', []));
  const [coinHistory, setCoinHistory] = useState<CoinTransaction[]>(() => safeReadStorage('coin_history', []));
  const [creditTransactions, setCreditTransactions] = useState<CreditTransaction[]>(() => safeReadStorage('credit_tx', []));
  const [cosmetics, setCosmetics] = useState<AvatarCosmetic[]>(DEFAULT_COSMETICS);
  const [bounties, setBounties] = useState<CampusBounty[]>([]);
  const [bountySubmissions, setBountySubmissions] = useState<BountySubmission[]>(() => safeReadStorage('bounty_submissions', []));

  const isAuthenticated = currentUser.id !== 'guest';
  const [isAuthReady, setIsAuthReady] = useState<boolean>(
    () => !isLiveSupabaseConfigured || safeReadStorage<UserProfile>('user', GUEST_USER).id !== 'guest'
  );
  const currentUserRef = useRef(currentUser);
  const activeMatchRef = useRef(activeMatch);
  useEffect(() => { currentUserRef.current = currentUser; }, [currentUser]);
  useEffect(() => { activeMatchRef.current = activeMatch; }, [activeMatch]);

  // Persist reactive local cache
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_user`, JSON.stringify(currentUser));
      localStorage.setItem(`${STORAGE_KEY}_all_users`, JSON.stringify(allUsers));
      localStorage.setItem(`${STORAGE_KEY}_sub_requests`, JSON.stringify(subCommunityRequests));
      localStorage.setItem(`${STORAGE_KEY}_threads`, JSON.stringify(threads));
      localStorage.setItem(`${STORAGE_KEY}_squad_members`, JSON.stringify(squadMembers));
      localStorage.setItem(`${STORAGE_KEY}_squad_messages`, JSON.stringify(squadMessages));
      localStorage.setItem(`${STORAGE_KEY}_active_match`, JSON.stringify(activeMatch));
      localStorage.setItem(`${STORAGE_KEY}_match_messages`, JSON.stringify(matchMessages));
      localStorage.setItem(`${STORAGE_KEY}_bingo`, JSON.stringify(bingoSquares));
      localStorage.setItem(`${STORAGE_KEY}_friends`, JSON.stringify(campusFriends));
      localStorage.setItem(`${STORAGE_KEY}_coin_history`, JSON.stringify(coinHistory));
      localStorage.setItem(`${STORAGE_KEY}_credit_tx`, JSON.stringify(creditTransactions));
      localStorage.setItem(`${STORAGE_KEY}_bounty_submissions`, JSON.stringify(bountySubmissions));
    } catch {
      // ignore storage quota issues
    }
  }, [
    currentUser,
    allUsers,
    subCommunityRequests,
    threads,
    squadMembers,
    squadMessages,
    activeMatch,
    matchMessages,
    bingoSquares,
    campusFriends,
    coinHistory,
    creditTransactions,
    bountySubmissions
  ]);

  // Ensure challenge definitions load even if offline fallback is active
  useEffect(() => {
    if (bounties.length === 0) {
      unisecApi.getCampusBounties().then(setBounties);
    }
  }, [bounties.length]);

  // Live Supabase Session, Initial Hydration & WebSocket Realtime Sync
  useEffect(() => {
    if (!isLiveSupabaseConfigured) return;

    const hydrateUserScopedData = async (userId: string) => {
      const [match, liveCredit, liveCoins, liveBingo] = await Promise.all([
        unisecApi.fetchActiveMatch(userId),
        unisecApi.getCreditTransactions(userId),
        unisecApi.getCoinHistory(userId),
        unisecApi.getBingoCard(userId)
      ]);
      setActiveMatch(match);
      setCreditTransactions(liveCredit);
      setCoinHistory(liveCoins);
      if (liveBingo) setBingoSquares(liveBingo);
      if (match) {
        const msgs = await unisecApi.getMatchMessages(match.id);
        setMatchMessages(msgs);
      }
    };

    const initAuthFast = async () => {
      try {
        const sessionUser = await unisecApi.getCurrentSessionUser();
        if (sessionUser) {
          setCurrentUser(sessionUser);
          await hydrateUserScopedData(sessionUser.id);
        } else {
          setCurrentUser(prev => (prev.id.startsWith('sec-') ? prev : GUEST_USER));
        }
      } catch {
        setCurrentUser(prev => (prev.id.startsWith('sec-') ? prev : GUEST_USER));
      } finally {
        setIsAuthReady(true);
      }
    };

    const initLiveSync = async () => {
      const [liveCommunities, liveSubReqs, liveProfiles, liveThreads, liveSquadMembers, liveSquadMsgs, liveBounties, liveSubmissions] = await Promise.all([
        unisecApi.getCommunities(),
        unisecApi.getSubCommunityRequests(),
        unisecApi.getAllProfiles(),
        unisecApi.getThreads(),
        unisecApi.getAllSquadMembers(),
        unisecApi.getAllSquadMessages(),
        unisecApi.getCampusBounties(),
        unisecApi.getBountySubmissions()
      ]);

      if (liveCommunities && liveCommunities.length > 0) setCommunities(liveCommunities);
      if (liveSubReqs) setSubCommunityRequests(liveSubReqs);
      if (liveProfiles) setAllUsers(liveProfiles);
      if (liveThreads) setThreads(liveThreads);
      if (liveSquadMembers) setSquadMembers(liveSquadMembers);
      if (liveSquadMsgs) setSquadMessages(liveSquadMsgs);
      if (liveBounties) setBounties(liveBounties);
      if (liveSubmissions) setBountySubmissions(liveSubmissions);
    };

    initAuthFast();
    initLiveSync();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        setCurrentUser(prev => (prev.id.startsWith('sec-') ? prev : GUEST_USER));
        return;
      }
      const prof = await unisecApi.getProfile(session.user.id);
      if (prof) {
        setCurrentUser(prof);
        await hydrateUserScopedData(prof.id);
      }
    });

    // Live Multi-Device Realtime Subscription Channel
    const realtimeChannel = supabase
      .channel('unisec-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'threads' }, (payload) => {
        const row = payload.new as any;
        if (!row?.id) return;
        const mapped: Thread = {
          id: row.id,
          community_id: row.community_id,
          creator_id: row.creator_id,
          creator_alias: row.creator_alias || 'student',
          creator_cohort: row.creator_cohort || "SEC '28",
          creator_reliability: Number(row.creator_reliability || 98),
          title: row.title,
          content: row.content,
          intent_type: row.intent_type,
          total_slots: row.total_slots,
          filled_slots: row.filled_slots,
          deadline: row.deadline || 'In 3 days',
          event_date: row.event_date,
          skill_tags: row.skill_tags || [],
          status: row.status,
          is_boosted: Boolean(row.is_boosted),
          created_at: row.created_at
        };
        setThreads(prev => {
          const exists = prev.some(t => t.id === mapped.id);
          return exists ? prev.map(t => t.id === mapped.id ? mapped : t) : [mapped, ...prev];
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'squad_members' }, (payload) => {
        const m = payload.new as any;
        if (!m?.thread_id) return;
        const mapped: SquadMember = {
          id: m.id,
          thread_id: m.thread_id,
          user_id: m.user_id,
          user_alias: m.user_alias || 'student',
          user_cohort: m.user_cohort || "SEC '28",
          user_reliability: Number(m.user_reliability || 100),
          pitch: m.pitch || '',
          status: m.status,
          showed_up: m.showed_up,
          created_at: m.created_at
        };
        setSquadMembers(prev => {
          const list = prev[m.thread_id] || [];
          const exists = list.some(item => item.id === mapped.id);
          return {
            ...prev,
            [m.thread_id]: exists ? list.map(item => item.id === mapped.id ? mapped : item) : [...list, mapped]
          };
        });
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages' }, (payload) => {
        const msg = payload.new as any;
        if (!msg?.id) return;
        if (msg.thread_id) {
          const squadMsg: SquadChatMessage = {
            id: msg.id,
            thread_id: msg.thread_id,
            sender_id: msg.sender_id,
            sender_alias: msg.sender_alias || 'teammate',
            content: msg.content,
            created_at: 'Just now'
          };
          setSquadMessages(prev => {
            const list = prev[msg.thread_id] || [];
            if (list.some(x => x.id === squadMsg.id)) return prev;
            return { ...prev, [msg.thread_id]: [...list, squadMsg] };
          });
        } else if (msg.match_id && activeMatchRef.current?.id === msg.match_id) {
          const dm: DirectMessage = {
            id: msg.id,
            match_id: msg.match_id,
            sender_id: msg.sender_id,
            sender_alias: msg.sender_alias || 'classmate',
            content: msg.content,
            is_system: Boolean(msg.is_system_message),
            created_at: 'Just now'
          };
          setMatchMessages(prev => prev.some(x => x.id === dm.id) ? prev : [...prev, dm]);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classmate_matches' }, async () => {
        const uid = currentUserRef.current.id;
        if (uid && uid !== 'guest') {
          const freshMatch = await unisecApi.fetchActiveMatch(uid);
          if (freshMatch) setActiveMatch(freshMatch);
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'communities' }, (payload) => {
        const c = payload.new as any;
        if (!c?.id) return;
        const mapped: Community = {
          id: c.id,
          slug: c.slug,
          title: c.title,
          description: c.description || '',
          icon: c.icon || 'Building2',
          is_official: Boolean(c.is_official)
        };
        setCommunities(prev => prev.some(x => x.id === mapped.id) ? prev : [...prev, mapped]);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sub_community_requests' }, (payload) => {
        const r = payload.new as any;
        if (!r?.id) return;
        const mapped: SubCommunityRequest = {
          id: r.id,
          title: r.title,
          departmentOrClub: r.department_or_club,
          reason: r.reason,
          requester_alias: r.requester_alias,
          status: r.status,
          created_at: 'Just now'
        };
        setSubCommunityRequests(prev => {
          const exists = prev.some(x => x.id === mapped.id);
          return exists ? prev.map(x => x.id === mapped.id ? mapped : x) : [mapped, ...prev];
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, (payload) => {
        const p = payload.new as any;
        if (!p?.id) return;
        setAllUsers(prev => prev.map(u => u.id === p.id ? { ...u, ...p } : u));
        if (currentUserRef.current.id === p.id) {
          setCurrentUser(prev => ({ ...prev, ...p }));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bounty_submissions' }, (payload) => {
        const s = payload.new as any;
        if (!s?.id) return;
        const mapped: BountySubmission = {
          id: s.id,
          bounty_id: s.bounty_id,
          submitter_id: s.submitter_id,
          submitter_alias: s.submitter_alias,
          submitter_dept: s.submitter_dept,
          squad_thread_id: s.squad_thread_id,
          squad_title: s.squad_title,
          project_title: s.project_title,
          summary: s.summary,
          demo_url: s.demo_url,
          votes_count: Number(s.votes_count || 0),
          voter_ids: Array.isArray(s.voter_ids) ? s.voter_ids : [],
          created_at: s.created_at
        };
        setBountySubmissions(prev => {
          const exists = prev.some(x => x.id === mapped.id);
          const next = exists ? prev.map(x => x.id === mapped.id ? mapped : x) : [mapped, ...prev];
          return [...next].sort((a, b) => b.votes_count - a.votes_count);
        });
      })
      .subscribe();

    return () => {
      authListener?.subscription.unsubscribe();
      supabase.removeChannel(realtimeChannel);
    };
  }, []);

  // Compute Department Wars Leaderboard dynamically from registered users
  const departmentRanks = useMemo<DepartmentWarRank[]>(() => {
    const map = new Map<Department, DepartmentWarRank>();
    const mainDepts: Department[] = ['CSE', 'ECE', 'CYBER', 'IOT', 'AIML', 'MECH', 'EEE', 'IT', 'BME', 'AIDS', 'CIVIL', 'CHEM', 'AGRI', 'EIE', 'MDE'];

    for (const d of mainDepts) {
      map.set(d, {
        dept: d,
        name: DEPT_FULL_NAMES[d],
        total_students: 0,
        total_coins: 0,
        avg_reliability: 100.0,
        streak_aggregate: 0
      });
    }

    const usersToTally = allUsers.length > 0
      ? allUsers
      : (isAuthenticated ? [currentUser] : []);

    const relSums: Record<string, number> = {};
    for (const u of usersToTally) {
      if (!u.dept || u.dept === 'GEN') continue;
      const entry = map.get(u.dept) || {
        dept: u.dept,
        name: DEPT_FULL_NAMES[u.dept] || u.dept,
        total_students: 0,
        total_coins: 0,
        avg_reliability: 100.0,
        streak_aggregate: 0
      };
      entry.total_students += 1;
      entry.total_coins += u.coin_balance || 0;
      entry.streak_aggregate += u.weekly_streak || 0;
      relSums[u.dept] = (relSums[u.dept] || 0) + (u.reliability_score || 100);
      entry.avg_reliability = Number((relSums[u.dept] / entry.total_students).toFixed(1));
      map.set(u.dept, entry);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.total_coins !== a.total_coins) return b.total_coins - a.total_coins;
      return b.total_students - a.total_students;
    });
  }, [allUsers, currentUser, isAuthenticated]);

  const signIn = async (identifier: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const cleanId = identifier.trim().replace(/^@/, '');
    const isUniversalPass = pass.trim() === '12345';

    // Resolve against official 5,040 Saveetha student directory (Name, Reg No, Ref No, or Barcode payload)
    let directoryStudent = await lookupRealStudent(cleanId);
    if (!directoryStudent) {
      const verified = await verifyStudentFromIDCard(cleanId);
      if (verified.success && verified.profile) {
        directoryStudent = verified.profile;
      }
    }

    const existingUser = allUsers.find(
      u =>
        u.alias.toLowerCase() === cleanId.toLowerCase() ||
        u.reg_no.toLowerCase() === cleanId.toLowerCase() ||
        (directoryStudent && u.reg_no === directoryStudent.reg_no)
    );

    const supabaseLookupKey = directoryStudent?.reg_no || existingUser?.reg_no || cleanId;

    if (isLiveSupabaseConfigured) {
      const res = await unisecApi.signInWithCredentials(supabaseLookupKey, pass);
      if (res.success && res.user) {
        setCurrentUser(res.user);
        setAllUsers(prev => prev.some(u => u.id === res.user!.id) ? prev : [res.user!, ...prev]);
        const match = await unisecApi.fetchActiveMatch(res.user.id);
        setActiveMatch(match);
        const liveCredit = await unisecApi.getCreditTransactions(res.user.id);
        setCreditTransactions(liveCredit);
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.3 } });
        return { success: true };
      }

      // Universal Passcode 12345: auto-provision or authenticate any verified Saveetha student
      if (isUniversalPass && directoryStudent) {
        const emailAlias = `${directoryStudent.reg_no.toLowerCase()}@saveetha.ac.in`;
        const aliasOccupied = allUsers.some(u => u.alias.toLowerCase() === directoryStudent!.alias.toLowerCase());
        const targetAlias = aliasOccupied
          ? `${directoryStudent.alias.slice(0, 18)}_${directoryStudent.reg_no.slice(-4)}`.toLowerCase()
          : directoryStudent.alias;

        const provisioned = await unisecApi.signUpWithStudentCredentials({
          email: emailAlias,
          password: 'Saveetha#12345',
          regNo: directoryStudent.reg_no,
          legalName: directoryStudent.legal_name,
          alias: targetAlias,
        });

        if (provisioned.success && provisioned.user) {
          setCurrentUser(provisioned.user);
          setAllUsers(prev => prev.some(u => u.id === provisioned.user!.id) ? prev : [provisioned.user!, ...prev]);
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.3 } });
          return { success: true };
        }

        const fallbackUser: UserProfile = existingUser
          ? { ...existingUser, id: directoryStudent.id }
          : directoryStudent;
        setCurrentUser(fallbackUser);
        setAllUsers(prev => prev.some(u => u.reg_no === fallbackUser.reg_no) ? prev : [fallbackUser, ...prev]);
        confetti({ particleCount: 40, spread: 50, origin: { y: 0.3 } });
        return { success: true };
      }

      if (isUniversalPass && existingUser) {
        setCurrentUser(existingUser);
        confetti({ particleCount: 40, spread: 50, origin: { y: 0.3 } });
        return { success: true };
      }

      return { success: false, error: res.error || 'Invalid credentials' };
    }

    // Offline verified directory login
    const found = existingUser || directoryStudent;
    if (found) {
      if (!isUniversalPass && !pass.trim()) {
        return { success: false, error: 'Enter password (12345 is pass for all students).' };
      }
      setCurrentUser(found);
      setAllUsers(prev => prev.some(u => u.reg_no === found.reg_no) ? prev : [found, ...prev]);
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.3 } });
      return { success: true };
    }
    return { success: false, error: `No verified Saveetha student found for "${identifier}".` };
  };

  const signUp = async (params: { email: string; password: string; regNo: string; legalName: string; alias: string }): Promise<{ success: boolean; error?: string }> => {
    if (allUsers.some(u => u.alias.toLowerCase() === params.alias.toLowerCase())) {
      return { success: false, error: `@${params.alias} is already registered.` };
    }

    if (isLiveSupabaseConfigured) {
      const res = await unisecApi.signUpWithStudentCredentials(params);
      if (res.success && res.user) {
        setCurrentUser(res.user);
        setAllUsers(prev => [...prev, res.user!]);
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.4 } });
        return { success: true };
      }
      return { success: false, error: res.error || 'Registration failed' };
    }

    return { success: false, error: 'Live Supabase backend is required for account registration.' };
  };

  const signOut = async () => {
    setCurrentUser(GUEST_USER);
    setActiveMatch(null);
    setMatchMessages([]);
    setCreditTransactions([]);
    setCoinHistory([]);
    localStorage.removeItem(`${STORAGE_KEY}_user`);
    await unisecApi.signOut();
  };

  const addCoins = (amount: number, description: string) => {
    if (!isAuthenticated) return;
    setCurrentUser(prev => {
      const newBal = prev.coin_balance + amount;
      const tx: CoinTransaction = {
        id: `tx-${Date.now()}`,
        user_id: prev.id,
        delta: amount,
        balance_after: newBal,
        tx_type: 'squad_complete',
        description,
        created_at: 'Just now'
      };
      setCoinHistory(h => [tx, ...h]);
      return { ...prev, coin_balance: newBal };
    });
  };

  const deductCoins = (amount: number, description: string): boolean => {
    if (!isAuthenticated || currentUser.coin_balance < amount) return false;
    setCurrentUser(prev => {
      const newBal = prev.coin_balance - amount;
      const tx: CoinTransaction = {
        id: `tx-${Date.now()}`,
        user_id: prev.id,
        delta: -amount,
        balance_after: newBal,
        tx_type: 'avatar_cosmetic',
        description,
        created_at: 'Just now'
      };
      setCoinHistory(h => [tx, ...h]);
      return { ...prev, coin_balance: newBal };
    });
    return true;
  };

  const vouchForPeer = (targetAlias: string) => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in with your Saveetha ID first.' };
    }
    if (currentUser.vouch_tokens_available <= 0) {
      return { success: false, message: 'You have 0 Vouch Tokens left.' };
    }
    const target = allUsers.find(u => u.alias.toLowerCase() === targetAlias.toLowerCase());
    if (!target) {
      return { success: false, message: `Registered student @${targetAlias} not found.` };
    }
    if (target.is_verified) {
      return { success: false, message: `@${targetAlias} is already verified.` };
    }

    setCurrentUser(prev => ({ ...prev, vouch_tokens_available: prev.vouch_tokens_available - 1 }));
    setAllUsers(users => users.map(u => {
      if (u.id === target.id) {
        return { ...u, is_verified: true, vouch_tokens_available: u.vouch_tokens_available + 3 };
      }
      if (u.id === currentUser.id) {
        return { ...u, vouch_tokens_available: u.vouch_tokens_available - 1 };
      }
      return u;
    }));

    unisecApi.vouchForPeer(currentUser.id, targetAlias);
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
    return { success: true, message: `Successfully vouched for @${target.alias}!` };
  };

  const requestSubCommunity = (data: { title: string; departmentOrClub: string; reason: string }) => {
    if (!isAuthenticated) return;
    const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `req-${Date.now()}`;
    const req: SubCommunityRequest = {
      id: reqId,
      title: data.title,
      departmentOrClub: data.departmentOrClub,
      reason: data.reason,
      requester_alias: currentUser.alias,
      status: 'pending',
      created_at: 'Just now',
    };
    setSubCommunityRequests(prev => [req, ...prev]);
    unisecApi.createSubCommunityRequest({
      id: reqId,
      title: data.title,
      departmentOrClub: data.departmentOrClub,
      reason: data.reason,
      requesterId: currentUser.id,
      requesterAlias: currentUser.alias
    });
  };

  const createThread = async (data: {
    communityId: string;
    title: string;
    content: string;
    intentType: IntentType;
    totalSlots: number;
    deadline: string;
    skillTags: string[];
  }): Promise<{ success: boolean; message?: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Please Sign In or Register with your Saveetha ID before posting a thread.' };
    }

    const threadUuid = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `th-${Date.now()}`;

    const resolvedCommunityId = communities.find(c => c.id === data.communityId)?.id
      || communities[0]?.id
      || data.communityId;

    const newThread: Thread = {
      id: threadUuid,
      community_id: resolvedCommunityId,
      creator_id: currentUser.id,
      creator_alias: currentUser.alias,
      creator_cohort: `${currentUser.dept} '${String(currentUser.batch_year).slice(-2)}`,
      creator_reliability: currentUser.reliability_score,
      title: data.title,
      content: data.content,
      intent_type: data.intentType,
      total_slots: data.totalSlots,
      filled_slots: 1,
      deadline: data.deadline,
      skill_tags: data.skillTags,
      status: 'open',
      is_boosted: false,
      created_at: 'Just now'
    };

    setThreads(prev => [newThread, ...prev]);

    const creatorMember: SquadMember = {
      id: `sm-${Date.now()}`,
      thread_id: newThread.id,
      user_id: currentUser.id,
      user_alias: currentUser.alias,
      user_cohort: newThread.creator_cohort,
      user_reliability: currentUser.reliability_score,
      pitch: 'Squad Creator',
      status: 'accepted',
      showed_up: null,
      created_at: 'Just now'
    };

    setSquadMembers(sm => ({ ...sm, [newThread.id]: [creatorMember] }));
    setSquadMessages(sm => ({
      ...sm,
      [newThread.id]: [{
        id: `smsg-${Date.now()}`,
        thread_id: newThread.id,
        sender_id: currentUser.id,
        sender_alias: currentUser.alias,
        content: 'Thread created! Waiting for squad mates.',
        created_at: 'Just now'
      }]
    }));

    const apiRes = await unisecApi.createThread({
      id: threadUuid,
      communityId: resolvedCommunityId,
      creator: currentUser,
      title: data.title,
      content: data.content,
      intentType: data.intentType,
      totalSlots: data.totalSlots,
      deadline: data.deadline,
      skillTags: data.skillTags
    });

    if (!apiRes.success) {
      // Roll back optimistic state so user sees real database failure instead of fake local-only thread
      setThreads(prev => prev.filter(t => t.id !== threadUuid));
      return { success: false, message: apiRes.error || 'Failed to save thread to Supabase.' };
    }

    confetti({ particleCount: 50, spread: 70, origin: { y: 0.6 } });
    return { success: true };
  };

  const applyToSquad = (threadId: string, pitch: string): boolean => {
    if (!isAuthenticated) return false;
    const existing = (squadMembers[threadId] || []).find(m => m.user_id === currentUser.id || m.user_alias === currentUser.alias);
    if (existing) return false;

    const newApplicant: SquadMember = {
      id: `sm-${Date.now()}`,
      thread_id: threadId,
      user_id: currentUser.id,
      user_alias: currentUser.alias,
      user_cohort: `${currentUser.dept} '${String(currentUser.batch_year).slice(-2)}`,
      user_reliability: currentUser.reliability_score,
      pitch,
      status: 'applied',
      showed_up: null,
      created_at: 'Just now'
    };

    setSquadMembers(prev => ({ ...prev, [threadId]: [...(prev[threadId] || []), newApplicant] }));
    unisecApi.applyToSquad({ threadId, user: currentUser, pitch });
    confetti({ particleCount: 30, spread: 40, origin: { y: 0.7 } });
    return true;
  };

  const acceptSquadApplicant = (threadId: string, memberId: string) => {
    setSquadMembers(prev => {
      const list = prev[threadId] || [];
      return { ...prev, [threadId]: list.map(m => m.id === memberId ? { ...m, status: 'accepted' as const } : m) };
    });

    setThreads(prev => prev.map(t => {
      if (t.id === threadId) {
        const nextFilled = t.filled_slots + 1;
        return { ...t, filled_slots: nextFilled, status: nextFilled >= t.total_slots ? 'squad_full' : t.status };
      }
      return t;
    }));

    unisecApi.acceptSquadApplicant(memberId);
  };

  const lockSquad = (threadId: string) => {
    setThreads(prev => prev.map(t => t.id === threadId ? { ...t, status: 'squad_full' } : t));

    setSquadMembers(prev => {
      const members = prev[threadId] || [];
      const updated = members.map(m => {
        const fullProf = allUsers.find(u => u.id === m.user_id || u.alias === m.user_alias);
        return {
          ...m,
          status: m.status === 'applied' ? ('rejected' as const) : m.status,
          revealed_legal_name: fullProf?.legal_name || m.user_alias,
          revealed_reg_no: fullProf?.reg_no || 'Verified Member'
        };
      });
      return { ...prev, [threadId]: updated };
    });

    unisecApi.lockSquad(threadId);
    setSquadMessages(sm => ({
      ...sm,
      [threadId]: [
        ...(sm[threadId] || []),
        {
          id: `smsg-${Date.now()}`,
          thread_id: threadId,
          sender_id: 'system',
          sender_alias: 'Squad Coordinator',
          content: '🔒 Squad locked! Teammates\' real names and Register Numbers are revealed above.',
          created_at: 'Just now'
        }
      ]
    }));

    addCoins(100, 'Squad Locked (+100 Coins)');
    confetti({ particleCount: 90, spread: 80, origin: { y: 0.5 } });
  };

  const submitSquadAttendance = (threadId: string, memberId: string, didShowUp: boolean) => {
    setSquadMembers(prev => {
      const list = prev[threadId] || [];
      return { ...prev, [threadId]: list.map(m => m.id === memberId ? { ...m, showed_up: didShowUp } : m) };
    });
    unisecApi.recordSquadAttendance(memberId, didShowUp);
    if (didShowUp) {
      addCoins(25, 'Squad Attendance Confirmed (+1.5% Reliability)');
    }
  };

  const sendSquadMessage = (threadId: string, content: string) => {
    if (!isAuthenticated || !content.trim()) return;
    const msgId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `smsg-${Date.now()}`;
    const msg: SquadChatMessage = {
      id: msgId,
      thread_id: threadId,
      sender_id: currentUser.id,
      sender_alias: currentUser.alias,
      content,
      created_at: 'Just now'
    };
    setSquadMessages(sm => ({ ...sm, [threadId]: [...(sm[threadId] || []), msg] }));
    unisecApi.sendSquadMessage({
      id: msgId,
      threadId,
      senderId: currentUser.id,
      senderAlias: currentUser.alias,
      content
    });
  };

  const submitIcebreakerAnswer = (answer: string) => {
    if (!activeMatch || !isAuthenticated) return;
    const isUser1 = currentUser.id === activeMatch.user1_id;
    const unlocked = Boolean(answer.trim() && activeMatch.peer_answer?.trim());

    setActiveMatch(prev => prev ? { ...prev, user_answer: answer, is_unlocked: unlocked } : null);
    unisecApi.submitIcebreakerAnswer(activeMatch.id, isUser1, answer);

    if (unlocked) {
      addCoins(100, 'Weekly Classmate Icebreaker Unlocked');
      confetti({ particleCount: 80, spread: 85, origin: { y: 0.6 } });
    }
  };

  const proposeClassmateNameReveal = () => {
    if (!activeMatch || !isAuthenticated) return;
    const isUser1 = currentUser.id === activeMatch.user1_id;
    const nextMutuallyRevealed = Boolean(activeMatch.peer_wants_reveal);

    setActiveMatch(prev => prev ? {
      ...prev,
      user_wants_reveal: true,
      is_mutually_revealed: nextMutuallyRevealed,
    } : null);

    unisecApi.revealMatchIdentity(activeMatch.id, isUser1);

    if (nextMutuallyRevealed) {
      const peerId = isUser1 ? activeMatch.user2_id : activeMatch.user1_id;
      const peer = allUsers.find(u => u.id === peerId);
      if (peer) {
        setCampusFriends(cf => cf.some(f => f.id === peer.id) ? cf : [
          ...cf,
          {
            id: peer.id,
            alias: peer.alias,
            legal_name: peer.legal_name,
            reg_no: peer.reg_no,
            cohort: `${peer.dept} '${String(peer.batch_year).slice(-2)}`,
            unlockedVia: 'mutual_reveal',
            unlocked_at: 'Just now'
          }
        ]);
      }
      addCoins(50, 'Mutual Classmate Name Reveal Unlocked');
      confetti({ particleCount: 110, spread: 95, origin: { y: 0.5 } });
    }
  };

  const sendDirectMessage = (content: string) => {
    if (!isAuthenticated || !content.trim() || !activeMatch) return;
    const msgId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `dm-${Date.now()}`;
    const recipientId = currentUser.id === activeMatch.user1_id ? activeMatch.user2_id : activeMatch.user1_id;
    const userMsg: DirectMessage = {
      id: msgId,
      match_id: activeMatch.id,
      sender_id: currentUser.id,
      sender_alias: currentUser.alias,
      content,
      created_at: 'Just now'
    };
    setMatchMessages(msgs => [...msgs, userMsg]);
    unisecApi.sendMatchMessage({
      id: msgId,
      matchId: activeMatch.id,
      senderId: currentUser.id,
      recipientId,
      senderAlias: currentUser.alias,
      content
    });
  };

  const scanBingoQR = async (qrData: string, gridIndex: number): Promise<{ success: boolean; message: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in with your Saveetha ID before scanning.' };
    }
    const square = bingoSquares.find(b => b.id === gridIndex);
    if (!square) return { success: false, message: 'Invalid square.' };
    if (square.is_completed) return { success: false, message: 'Square already checked off!' };

    // Extract peer identifier from `UNISPEC:<id>:<salt>`
    const parts = qrData.split(':');
    const rawId = parts.length >= 2 ? parts[1] : qrData.trim();

    if (rawId === currentUser.id || rawId === `sec-${currentUser.reg_no}`) {
      return { success: false, message: 'You cannot scan your own Passport!' };
    }

    let peer = allUsers.find(u => u.id === rawId || u.reg_no === rawId);
    if (!peer) {
      const regCandidate = rawId.startsWith('sec-') ? rawId.slice(4) : rawId;
      peer = (await lookupRealStudent(regCandidate)) || undefined;
    }

    if (!peer) {
      return { success: false, message: 'Scanned code did not match a verified Saveetha student.' };
    }

    const peerCohort = `${peer.dept} '${String(peer.batch_year).slice(-2)}`;

    const updatedSquares = bingoSquares.map(s => s.id === gridIndex ? {
      ...s,
      is_completed: true,
      scanned_friend_alias: peer!.alias,
      scanned_cohort: peerCohort,
      completed_at: 'Just now'
    } : s);
    setBingoSquares(updatedSquares);
    unisecApi.saveBingoCard(currentUser.id, updatedSquares);

    setCampusFriends(prev => prev.some(f => f.reg_no === peer!.reg_no) ? prev : [
      {
        id: peer!.id,
        alias: peer!.alias,
        legal_name: peer!.legal_name,
        reg_no: peer!.reg_no,
        cohort: `${peerCohort} • Sec ${peer!.section}`,
        unlockedVia: 'qr_bingo',
        unlocked_at: 'Just now'
      },
      ...prev
    ]);

    const rewardDesc = `Campus Bingo: Verified ${peer.legal_name || peer.alias} (+50 Coins)`;
    addCoins(50, rewardDesc);
    unisecApi.recordCoinTransaction({
      userId: currentUser.id,
      delta: 50,
      txType: 'bingo_scan',
      description: rewardDesc
    });
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    return { success: true, message: `Verified ${peer.legal_name} (${peerCohort})! +50 Coins awarded.` };
  };

  const buyAndEquipCosmetic = (cosmetic: AvatarCosmetic): boolean => {
    if (!isAuthenticated) return false;
    if (!cosmetic.isUnlocked) {
      const ok = deductCoins(cosmetic.price, `Unlocked ${cosmetic.name}`);
      if (!ok) return false;
      setCosmetics(list => list.map(c => c.id === cosmetic.id ? { ...c, isUnlocked: true } : c));
    }

    setCurrentUser(u => {
      if (cosmetic.type === 'color') return { ...u, avatar_color: cosmetic.value };
      if (cosmetic.type === 'jacket') return { ...u, equipped_jacket: cosmetic.value };
      if (cosmetic.type === 'hair') return { ...u, equipped_hair: cosmetic.value };
      return u;
    });

    confetti({ particleCount: 40, spread: 50, origin: { y: 0.6 } });
    return true;
  };

  const drawCreditLine = (amount: number, purpose: string, dueDays: number = 14) => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in with your Saveetha ID to access Campus Trust Credit.' };
    }
    const limit = currentUser.credit_limit || 1000;
    const used = currentUser.credit_used || 0;
    const available = limit - used;

    if (!currentUser.is_verified) {
      return { success: false, message: 'Account must be verified before drawing Campus Credit.' };
    }
    if (currentUser.credit_status === 'frozen') {
      return { success: false, message: 'Credit line is currently frozen.' };
    }
    if (amount <= 0 || amount > available) {
      return { success: false, message: `Insufficient available credit. Remaining: 🪙${available}` };
    }

    const newUsed = used + amount;
    setCurrentUser(prev => ({ ...prev, credit_used: newUsed, credit_status: 'drawdown_active' }));
    setAllUsers(users => users.map(u => u.id === currentUser.id ? { ...u, credit_used: newUsed, credit_status: 'drawdown_active' } : u));

    const newTx: CreditTransaction = {
      id: `ctx-${Date.now()}`,
      user_id: currentUser.id,
      user_alias: currentUser.alias,
      amount,
      type: 'drawdown',
      purpose,
      status: 'completed',
      due_date: `In ${dueDays} days`,
      created_at: 'Just now'
    };

    setCreditTransactions(prev => [newTx, ...prev]);
    unisecApi.drawCreditLine(currentUser.id, amount, purpose, dueDays);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    return { success: true, message: `Successfully drawn 🪙${amount} for ${purpose}!` };
  };

  const repayCreditLine = (amount: number) => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in first.' };
    }
    const used = currentUser.credit_used || 0;
    if (used <= 0) {
      return { success: false, message: 'No outstanding debt to repay.' };
    }

    const repayAmt = Math.min(amount, used);
    const newUsed = used - repayAmt;
    const newStatus: CreditStatus = newUsed <= 0 ? 'good_standing' : 'drawdown_active';
    const newReliability = Math.min(100, (currentUser.reliability_score || 100.0) + 1.5);

    setCurrentUser(prev => ({ ...prev, credit_used: newUsed, credit_status: newStatus, reliability_score: newReliability }));
    setAllUsers(users => users.map(u => u.id === currentUser.id ? { ...u, credit_used: newUsed, credit_status: newStatus, reliability_score: newReliability } : u));

    const newTx: CreditTransaction = {
      id: `ctx-${Date.now()}`,
      user_id: currentUser.id,
      user_alias: currentUser.alias,
      amount: repayAmt,
      type: 'repayment',
      purpose: 'Credit Line Repayment',
      status: 'completed',
      created_at: 'Just now'
    };

    setCreditTransactions(prev => [newTx, ...prev]);
    addCoins(50, 'On-time Credit Line Repayment Bonus (+1.5% Reliability)');
    unisecApi.repayCreditLine(currentUser.id, repayAmt);
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.5 } });
    return { success: true, message: `Repayment of 🪙${repayAmt} confirmed! +1.5% Reliability Score & +50 Coins awarded.` };
  };

  const adminAdjustCredit = (targetUserId: string, newLimit: number, reason: string) => {
    if (currentUser.role !== 'admin' && currentUser.role !== 'dept_rep') {
      return { success: false, message: 'Unauthorized. Admin role required.' };
    }

    setAllUsers(users => users.map(u => u.id === targetUserId ? { ...u, credit_limit: newLimit } : u));
    if (currentUser.id === targetUserId) {
      setCurrentUser(prev => ({ ...prev, credit_limit: newLimit }));
    }

    const targetUser = allUsers.find(u => u.id === targetUserId);
    const newTx: CreditTransaction = {
      id: `ctx-${Date.now()}`,
      user_id: targetUserId,
      user_alias: targetUser?.alias || 'student',
      amount: newLimit,
      type: 'limit_adjustment',
      purpose: `Admin Adjusted Limit to 🪙${newLimit}`,
      status: 'completed',
      admin_notes: reason,
      created_at: 'Just now'
    };

    setCreditTransactions(prev => [newTx, ...prev]);
    unisecApi.adminAdjustCreditLimit(currentUser.id, targetUserId, newLimit, reason);
    return { success: true, message: `Credit limit updated to 🪙${newLimit} for @${targetUser?.alias || 'student'}.` };
  };

  const adminApproveSubCommunity = async (requestId: string) => {
    const req = subCommunityRequests.find(r => r.id === requestId);
    if (!req) return;
    setSubCommunityRequests(list => list.map(r => r.id === requestId ? { ...r, status: 'approved' } : r));

    const createdLive = await unisecApi.approveSubCommunityRequest(req, currentUser.id);
    const newComm: Community = createdLive || {
      id: `comm-${Date.now()}`,
      slug: req.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title: req.title,
      description: req.reason,
      icon: 'Building2',
      is_official: false,
      member_count: 1
    };
    setCommunities(prev => prev.some(c => c.id === newComm.id) ? prev : [...prev, newComm]);
    confetti({ particleCount: 80, spread: 90, origin: { y: 0.5 } });
  };

  const requestCohortMatch = async (): Promise<{ success: boolean; message: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in with your Saveetha ID first.' };
    }
    const res = await unisecApi.requestCohortMatch(currentUser.id);
    if (res.success) {
      const freshMatch = await unisecApi.fetchActiveMatch(currentUser.id);
      if (freshMatch) {
        setActiveMatch(freshMatch);
        const msgs = await unisecApi.getMatchMessages(freshMatch.id);
        setMatchMessages(msgs);
      }
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.5 } });
    }
    return { success: res.success, message: res.message };
  };

  const recalculateMeritCredit = async (): Promise<{ success: boolean; message: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in first.' };
    }
    const res = await unisecApi.recalculateMeritCreditTier(currentUser.id);
    if (res.success && res.newLimit) {
      setCurrentUser(prev => ({ ...prev, credit_limit: res.newLimit! }));
      setAllUsers(users => users.map(u => u.id === currentUser.id ? { ...u, credit_limit: res.newLimit! } : u));
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.5 } });
    }
    return { success: res.success, message: res.message };
  };

  const togglePinBadge = (badge: BadgeType) => {
    if (!isAuthenticated) return;
    setCurrentUser(prev => {
      const current = prev.pinned_badges || [];
      if (current.includes(badge)) {
        return { ...prev, pinned_badges: current.filter(b => b !== badge) };
      }
      if (current.length >= 3) {
        return { ...prev, pinned_badges: [...current.slice(1), badge] };
      }
      return { ...prev, pinned_badges: [...current, badge] };
    });
  };

  const submitBountyEntry = async (params: {
    bountyId: string;
    projectTitle: string;
    summary: string;
    demoUrl: string;
    squadThreadId?: string | null;
    squadTitle?: string | null;
  }): Promise<{ success: boolean; message: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in with a verified student ID first.' };
    }
    const res = await unisecApi.submitBountyEntry({
      userId: currentUser.id,
      bountyId: params.bountyId,
      projectTitle: params.projectTitle,
      summary: params.summary,
      demoUrl: params.demoUrl,
      squadThreadId: params.squadThreadId,
      squadTitle: params.squadTitle
    });
    if (res.success && res.submission) {
      setBountySubmissions(prev => {
        const exists = prev.some(s => s.id === res.submission!.id);
        return exists
          ? prev.map(s => s.id === res.submission!.id ? res.submission! : s)
          : [res.submission!, ...prev];
      });
      if (res.bonusCoins && res.bonusCoins > 0) {
        setCurrentUser(prev => ({ ...prev, coin_balance: prev.coin_balance + res.bonusCoins! }));
        setAllUsers(prev => prev.map(u => u.id === currentUser.id ? { ...u, coin_balance: u.coin_balance + res.bonusCoins! } : u));
      }
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.55 } });
    }
    return { success: res.success, message: res.message };
  };

  const upvoteBountyEntry = async (submissionId: string): Promise<{ success: boolean; message: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Sign in first to cast verified peer votes.' };
    }
    const res = await unisecApi.upvoteBountyEntry(currentUser.id, submissionId);
    if (res.success) {
      setBountySubmissions(prev =>
        prev
          .map(s =>
            s.id === submissionId
              ? {
                  ...s,
                  votes_count: res.votesCount ?? s.votes_count + 1,
                  voter_ids: s.voter_ids.includes(currentUser.id) ? s.voter_ids : [...s.voter_ids, currentUser.id]
                }
              : s
          )
          .sort((a, b) => b.votes_count - a.votes_count)
      );
      confetti({ particleCount: 35, spread: 50, origin: { y: 0.65 } });
    }
    return { success: res.success, message: res.message };
  };

  return (
    <UniContext.Provider value={{
      currentUser,
      isAuthenticated,
      isAuthReady,
      allUsers,
      communities,
      subCommunityRequests,
      threads,
      squadMembers,
      squadMessages,
      activeMatch,
      matchMessages,
      bingoSquares,
      campusFriends,
      coinHistory,
      departmentRanks,
      cosmetics,
      creditTransactions,
      bounties,
      bountySubmissions,
      signIn,
      signUp,
      signOut,
      vouchForPeer,
      requestSubCommunity,
      createThread,
      applyToSquad,
      acceptSquadApplicant,
      lockSquad,
      submitSquadAttendance,
      sendSquadMessage,
      submitIcebreakerAnswer,
      requestCohortMatch,
      proposeClassmateNameReveal,
      sendDirectMessage,
      scanBingoQR,
      addCoins,
      deductCoins,
      buyAndEquipCosmetic,
      togglePinBadge,
      drawCreditLine,
      repayCreditLine,
      recalculateMeritCredit,
      adminAdjustCredit,
      adminApproveSubCommunity,
      submitBountyEntry,
      upvoteBountyEntry
    }}>
      {children}
    </UniContext.Provider>
  );
};

export const useUni = () => {
  const context = useContext(UniContext);
  if (!context) throw new Error('useUni must be used within a UniProvider');
  return context;
};
