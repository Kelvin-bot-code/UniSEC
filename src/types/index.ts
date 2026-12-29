// UniSEC Master Types (Phases 1 - 6)

export type Department = 
  | 'CSE' 
  | 'ECE' 
  | 'MECH' 
  | 'AIDS' 
  | 'CIVIL' 
  | 'IT' 
  | 'EEE' 
  | 'CYBER' 
  | 'IOT' 
  | 'AIML' 
  | 'BME' 
  | 'CHEM' 
  | 'AGRI' 
  | 'EIE' 
  | 'MDE' 
  | 'GEN';

export type IntentType = 
  | 'looking_for_team'
  | 'pitching_idea'
  | 'study_partner'
  | 'ride_split';

export type ThreadStatus = 'open' | 'squad_full' | 'completed' | 'archived';

export type SquadMemberStatus = 'applied' | 'accepted' | 'rejected' | 'left';

export type CoinTxType = 
  | 'match_reward'
  | 'squad_complete'
  | 'bingo_scan'
  | 'streak_bonus'
  | 'avatar_cosmetic'
  | 'thread_boost'
  | 'game_stake_lock'
  | 'game_stake_win'
  | 'game_stake_refund'
  | 'bounty_ship'
  | 'bounty_upvote';

export type BountyCategory = 'build_sprint' | 'dsa_speedrun' | 'hackathon' | 'research';

export interface CampusBounty {
  id: string;
  title: string;
  category: BountyCategory;
  description: string;
  prize_coins: number;
  deadline: string;
  min_reliability: number;
  status: 'active' | 'judging' | 'completed';
  created_by_dept: string;
  created_at: string;
}

export interface BountySubmission {
  id: string;
  bounty_id: string;
  submitter_id: string;
  submitter_alias: string;
  submitter_dept: string;
  squad_thread_id?: string | null;
  squad_title?: string | null;
  project_title: string;
  summary: string;
  demo_url: string;
  votes_count: number;
  voter_ids: string[];
  created_at: string;
}

export type BadgeType = 
  | 'icebreaker'
  | 'zero_ghosting'
  | 'hackathon_finalist'
  | 'bingo_master'
  | 'squad_leader';

export type UserRole = 'student' | 'admin' | 'dept_rep';

export interface RawStudentEntry {
  reg_no: string;
  name: string;
  dept: Department;
  year: string;
  ref_no?: string;
}

export type CreditStatus = 'good_standing' | 'drawdown_active' | 'frozen';

export interface CreditTransaction {
  id: string;
  user_id: string;
  user_alias: string;
  amount: number;
  type: 'drawdown' | 'repayment' | 'limit_adjustment' | 'emergency_grant';
  purpose: string;
  status: 'pending' | 'completed' | 'defaulted';
  due_date?: string;
  admin_notes?: string;
  created_at: string;
}

export interface UserProfile {
  id: string;
  reg_no: string;          // Hidden from public; locked to real identity
  legal_name: string;      // Hidden from public; revealed only in locked squads / mutual DM
  alias: string;           // Public @alias
  dept: Department;        // Auto-extracted from Reg No
  batch_year: number;      // e.g. 2028
  section: string;         // e.g. 'A'
  role?: UserRole;         // 'student' by default, or 'admin' / 'dept_rep'
  credit_limit: number;    // e.g. 1000 campus credit limit
  credit_used: number;     // active borrowed amount
  credit_status: CreditStatus;
  is_verified: boolean;
  vouch_tokens_available: number;
  reliability_score: number; // 0.00 to 100.00%
  coin_balance: number;
  weekly_streak: number;
  qr_passport_salt: string;
  avatar_url?: string;
  avatar_color?: string;
  equipped_jacket?: string;
  equipped_hair?: string;
  bio?: string;
  skills: string[];
  interests: string[];
  pinned_badges: BadgeType[];
  created_at: string;
}

export interface PeerVouch {
  id: string;
  voucher_id: string;
  vouchee_id: string;
  created_at: string;
}

export interface Community {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  is_official: boolean;
  member_count?: number;
}

export interface SubCommunityRequest {
  id: string;
  title: string;
  departmentOrClub: string;
  reason: string;
  requester_alias: string;
  status: 'pending' | 'approved';
  created_at: string;
}

export interface Thread {
  id: string;
  community_id: string;
  creator_id: string;
  creator_alias: string;
  creator_cohort: string;
  creator_reliability: number;
  title: string;
  content: string;
  intent_type: IntentType;
  total_slots: number;
  filled_slots: number;
  deadline: string;
  event_date?: string;
  skill_tags: string[];
  status: ThreadStatus;
  is_boosted: boolean;
  created_at: string;
}

export interface SquadMember {
  id: string;
  thread_id: string;
  user_id: string;
  user_alias: string;
  user_cohort: string;
  user_reliability: number;
  pitch: string;
  status: SquadMemberStatus;
  showed_up?: boolean | null;
  // Revealed when thread status is 'squad_full'
  revealed_legal_name?: string;
  revealed_reg_no?: string;
  created_at: string;
}

export interface SquadChatMessage {
  id: string;
  thread_id: string;
  sender_id: string;
  sender_alias: string;
  content: string;
  created_at: string;
}

export interface ClassmateMatch {
  id: string;
  user1_id: string;
  user2_id: string;
  matched_alias: string;
  dept: Department;
  batch_year: number;
  section: string;
  week_date: string;
  icebreaker_prompt: string;
  user_answer?: string;
  peer_answer?: string;
  is_unlocked: boolean;
  user_wants_reveal: boolean;
  peer_wants_reveal: boolean;
  is_mutually_revealed: boolean;
  revealed_legal_name?: string;
  revealed_reg_no?: string;
}

export interface DirectMessage {
  id: string;
  match_id?: string;
  sender_id: string;
  sender_alias: string;
  content: string;
  is_system?: boolean;
  created_at: string;
}

export interface BingoSquare {
  id: number; // 0..8
  prompt: string;
  is_completed: boolean;
  scanned_friend_alias?: string;
  scanned_cohort?: string;
  completed_at?: string;
}

export interface CampusFriend {
  id: string;
  alias: string;
  legal_name: string;
  reg_no: string;
  cohort: string;
  unlockedVia: 'qr_bingo' | 'squad_lock' | 'mutual_reveal';
  unlocked_at: string;
}

export interface CoinTransaction {
  id: string;
  user_id: string;
  delta: number;
  balance_after: number;
  tx_type: CoinTxType;
  description: string;
  created_at: string;
}

export interface DepartmentWarRank {
  dept: Department;
  name: string;
  total_students: number;
  total_coins: number;
  avg_reliability: number;
  streak_aggregate: number;
}

export interface AvatarCosmetic {
  id: string;
  type: 'jacket' | 'hair' | 'color';
  name: string;
  value: string;
  price: number;
  preview: string;
  isUnlocked?: boolean;
}

export type ProjectVisibility = 'public' | 'selected' | 'private';

export interface ProjectNeuron {
  id: string;
  label: string;
  roleHint: string;
  progress: number; // 0..100
  weight: number;
  lastSummary: string;
  contributors: string[];
}

export type ProjectProofType =
  | 'screenshot'
  | 'figma'
  | 'colab'
  | 'wokwi'
  | 'drive'
  | 'live_url'
  | 'github'
  | 'document';

export interface ProjectContribution {
  id: string;
  neuronId: string;
  neuronLabel: string;
  authorAlias: string;
  authorDept: string;
  summary: string;
  artifactLink?: string;
  proofType?: ProjectProofType;
  proofImageDataUrl?: string;
  proofFileName?: string;
  aiScore: number; // 0..100
  progressDelta: number;
  aiFeedback: string;
  aiNextStep: string;
  coinsAwarded: number;
  createdAt: number;
}

export interface ProjectDropoutRecord {
  id: string;
  authorAlias: string;
  authorDept: string;
  penaltyCoins: number;
  createdAt: number;
}

export interface GitHubCommitRef {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export interface GitHubRepoBinding {
  repoFullName: string;
  htmlUrl: string;
  defaultBranch: string;
  stars: number;
  openIssues: number;
  isPrivate: boolean;
  lastSyncedAt: number;
  lastSyncedSha?: string;
  rootPaths?: string[];
  recentCommits: GitHubCommitRef[];
}

export interface MiniProject {
  id: string;
  title: string;
  problemStatement: string;
  domain: string;
  techStack: string[];
  visibility: ProjectVisibility;
  ownerId: string;
  ownerAlias: string;
  ownerCohort: string;
  selectedMembers: string[]; // @aliases allowed to contribute (and view if private)
  neurons: ProjectNeuron[];
  contributions: ProjectContribution[];
  dropouts?: ProjectDropoutRecord[];
  github?: GitHubRepoBinding;
  overallProgress: number; // 0..100 weighted average
  aiHealthScore: number; // 0..100
  aiReviewNote: string;
  aiNextPriority: string;
  completedBonusAwarded?: boolean;
  createdAt: number;
  updatedAt: number;
}
