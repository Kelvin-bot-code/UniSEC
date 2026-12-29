import { supabase, isLiveSupabaseConfigured } from '../lib/supabase';
import { parseUniversityRegNo } from '../lib/regNoParser';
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
  CoinTransaction,
  IntentType,
  CreditTransaction,
  CampusBounty,
  BountySubmission
} from '../types';

/**
 * UniSEC Service Layer
 * Automatically delegates to live Supabase PostgreSQL when credentials exist,
 * and falls back seamlessly to local reactive engine when offline.
 */
export const unisecApi = {
  // ==========================================
  // 1. AUTHENTICATION & SESSION MANAGEMENT
  // ==========================================
  async signInWithCredentials(identifier: string, password: string): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: false, error: 'Supabase credentials not configured in environment or database modal.' };
    }

    try {
      const cleanIdentifier = identifier.trim().replace(/^@/, '');
      let email = cleanIdentifier;
      if (!email.includes('@')) {
        // Call SECURITY DEFINER RPC so login works even while anonymous under RLS
        const { data: resolvedEmail, error: rpcErr } = await supabase.rpc('resolve_login_email', {
          p_identifier: cleanIdentifier
        });

        if (!rpcErr && resolvedEmail) {
          email = resolvedEmail;
        } else {
          return { success: false, error: `No registered account found for "${cleanIdentifier}".` };
        }
      }

      const candidates = password.trim() === '12345' ? ['Saveetha#12345', '12345'] : [password];
      let lastError: any = null;

      for (const candidatePass of candidates) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password: candidatePass,
        });

        if (!error && data.user) {
          const profile = await this.getProfile(data.user.id);
          return { success: true, user: profile || undefined };
        }
        lastError = error;
      }

      return { success: false, error: lastError?.message || 'Invalid login credentials.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Authentication error' };
    }
  },

  async signUpWithStudentCredentials(params: {
    email: string;
    password: string;
    regNo: string;
    legalName: string;
    alias: string;
  }): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: false, error: 'Database connection required for live sign-up.' };
    }

    const effectivePassword = params.password.trim() === '12345' ? 'Saveetha#12345' : params.password;
    const cleanAlias = params.alias.trim().toLowerCase().replace(/^@/, '');

    try {
      const { data, error } = await supabase.auth.signUp({
        email: params.email,
        password: effectivePassword,
        options: {
          data: {
            reg_no: params.regNo.toUpperCase(),
            legal_name: params.legalName,
            alias: cleanAlias,
          }
        }
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        if (!data.session) {
          return {
            success: false,
            error: 'Supabase "Confirm email" is enabled. Go to Supabase Dashboard → Authentication → Providers → Email and disable "Confirm email" so students can register with their ID card immediately.'
          };
        }

        // Insert/Upsert profile in PostgreSQL linked to Supabase Auth UID
        const parsed = parseUniversityRegNo(params.regNo);
        const buildProfilePayload = (aliasCandidate: string) => ({
          id: data.user!.id,
          reg_no: params.regNo.toUpperCase(),
          legal_name: params.legalName,
          auth_email: params.email,
          alias: aliasCandidate,
          dept: parsed.dept || 'CSE',
          batch_year: parsed.batchYear || 2028,
          section: parsed.section || 'A',
          role: 'student',
          credit_limit: 1000.00,
          credit_used: 0.00,
          credit_status: 'good_standing',
          is_verified: true,
          vouch_tokens_available: 3,
          reliability_score: 100.00,
          coin_balance: 200,
          weekly_streak: 1
        });

        let { data: profile, error: profError } = await supabase
          .from('profiles')
          .upsert(buildProfilePayload(cleanAlias), { onConflict: 'id' })
          .select()
          .single();

        // Retry with reg-no suffix if another Saveetha student claimed the same short alias
        if (profError && (profError.code === '23505' || profError.message?.toLowerCase().includes('alias'))) {
          const uniqueAlias = `${cleanAlias.slice(0, 18)}_${params.regNo.slice(-4)}`.toLowerCase();
          const retry = await supabase
            .from('profiles')
            .upsert(buildProfilePayload(uniqueAlias), { onConflict: 'id' })
            .select()
            .single();
          profile = retry.data;
          profError = retry.error;
        }

        if (profError) {
          return { success: false, error: `Account created, but profile initialization failed: ${profError.message}` };
        }

        return { success: true, user: profile as UserProfile };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to complete registration' };
    }
  },

  async signOut(): Promise<void> {
    if (isLiveSupabaseConfigured) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
    }
  },

  async getCurrentSessionUser(): Promise<UserProfile | null> {
    if (!isLiveSupabaseConfigured) return null;

    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        return await this.getProfile(data.session.user.id);
      }
      return null;
    } catch {
      return null;
    }
  },

  // ==========================================
  // 2. PROFILES & VOUCHING
  // ==========================================
  async getProfile(userId: string): Promise<UserProfile | null> {
    if (!isLiveSupabaseConfigured) return null;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !data) return null;
      return data as UserProfile;
    } catch {
      return null;
    }
  },

  async getAllProfiles(): Promise<UserProfile[] | null> {
    if (!isLiveSupabaseConfigured) return null;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) return null;
      return data as UserProfile[];
    } catch {
      return null;
    }
  },

  async vouchForPeer(voucherId: string, targetAlias: string): Promise<{ success: boolean; message: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: true, message: 'Local vouch recorded (+1 Peer Vouch)' };
    }

    try {
      const { data, error } = await supabase.rpc('vouch_for_peer_by_alias', {
        p_voucher_id: voucherId,
        p_target_alias: targetAlias
      });

      if (error) {
        return { success: false, message: error.message };
      }

      return { success: true, message: data?.message || 'Vouch recorded successfully on PostgreSQL ledger!' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to submit vouch' };
    }
  },

  // ==========================================
  // 3. COMMUNITIES, THREADS & SQUAD ENGINE
  // ==========================================
  async getCommunities(): Promise<Community[] | null> {
    if (!isLiveSupabaseConfigured) return null;

    try {
      const { data, error } = await supabase
        .from('communities')
        .select('*')
        .order('created_at', { ascending: true });

      if (error || !data) return null;
      return data.map((c: any) => ({
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description || '',
        icon: c.icon || 'Sparkles',
        is_official: c.is_official ?? true,
        member_count: 150
      }));
    } catch {
      return null;
    }
  },

  async getThreads(communitySlug?: string): Promise<Thread[] | null> {
    if (!isLiveSupabaseConfigured) return null;

    try {
      let communityIdFilter: string | null = null;
      if (communitySlug && communitySlug !== 'all') {
        const { data: comm } = await supabase
          .from('communities')
          .select('id')
          .eq('slug', communitySlug)
          .maybeSingle();
        if (comm?.id) communityIdFilter = comm.id;
      }

      let query = supabase
        .from('threads')
        .select('*')
        .order('is_boosted', { ascending: false })
        .order('created_at', { ascending: false });

      if (communityIdFilter) {
        query = query.eq('community_id', communityIdFilter);
      }

      const { data, error } = await query;
      if (error || !data) return null;

      return data.map((t: any) => ({
        id: t.id,
        community_id: t.community_id,
        creator_id: t.creator_id,
        creator_alias: t.creator_alias || 'student_anon',
        creator_cohort: t.creator_cohort || "SEC '28",
        creator_reliability: Number(t.creator_reliability || 98.0),
        title: t.title,
        content: t.content,
        intent_type: t.intent_type as IntentType,
        total_slots: t.total_slots,
        filled_slots: t.filled_slots,
        deadline: t.deadline || 'In 3 days',
        event_date: t.event_date,
        skill_tags: t.skill_tags || [],
        status: t.status,
        is_boosted: Boolean(t.is_boosted),
        created_at: new Date(t.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      }));
    } catch {
      return null;
    }
  },

  async createThread(params: {
    id?: string;
    communityId: string;
    creator: UserProfile;
    title: string;
    content: string;
    intentType: IntentType;
    totalSlots: number;
    deadline: string;
    skillTags: string[];
  }): Promise<{ success: boolean; thread?: Thread; error?: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: true };
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const authUid = sessionData.session?.user?.id;
      if (!authUid) {
        return { success: false, error: 'Your login session expired. Please Sign In again.' };
      }

      const payload: Record<string, any> = {
        community_id: params.communityId,
        creator_id: authUid,
        creator_alias: params.creator.alias,
        creator_cohort: `${params.creator.dept} '${String(params.creator.batch_year).slice(-2)}`,
        creator_reliability: params.creator.reliability_score,
        title: params.title,
        content: params.content,
        intent_type: params.intentType,
        total_slots: params.totalSlots,
        filled_slots: 1,
        deadline: params.deadline,
        skill_tags: params.skillTags,
        status: 'open',
        is_boosted: false
      };
      if (params.id) payload.id = params.id;

      const { data, error } = await supabase
        .from('threads')
        .insert(payload)
        .select()
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, thread: data as Thread };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to publish thread' };
    }
  },

  async applyToSquad(params: {
    threadId: string;
    user: UserProfile;
    pitch: string;
  }): Promise<{ success: boolean; member?: SquadMember; error?: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: true };
    }

    try {
      const { data, error } = await supabase
        .from('squad_members')
        .insert({
          thread_id: params.threadId,
          user_id: params.user.id,
          user_alias: params.user.alias,
          user_cohort: `${params.user.dept} '${String(params.user.batch_year).slice(-2)}`,
          user_reliability: params.user.reliability_score,
          pitch: params.pitch,
          status: 'applied'
        })
        .select()
        .single();

      if (error) return { success: false, error: error.message };
      return { success: true, member: data as SquadMember };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  async lockSquad(threadId: string): Promise<{ success: boolean; error?: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: true };
    }

    try {
      const { error } = await supabase
        .from('threads')
        .update({ status: 'squad_full' })
        .eq('id', threadId);

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  async getAllSquadMembers(): Promise<Record<string, SquadMember[]> | null> {
    if (!isLiveSupabaseConfigured) return null;

    try {
      const { data, error } = await supabase
        .from('squad_members')
        .select('*')
        .order('created_at', { ascending: true });

      if (error || !data) return null;
      const grouped: Record<string, SquadMember[]> = {};
      for (const m of data as any[]) {
        if (!grouped[m.thread_id]) grouped[m.thread_id] = [];
        grouped[m.thread_id].push({
          id: m.id,
          thread_id: m.thread_id,
          user_id: m.user_id,
          user_alias: m.user_alias || 'student',
          user_cohort: m.user_cohort || "CSE '28",
          user_reliability: Number(m.user_reliability || 100),
          pitch: m.pitch || '',
          status: m.status,
          showed_up: m.showed_up,
          created_at: m.created_at
        });
      }
      return grouped;
    } catch {
      return null;
    }
  },

  async acceptSquadApplicant(memberId: string): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;
    try {
      const { error } = await supabase
        .from('squad_members')
        .update({ status: 'accepted' })
        .eq('id', memberId);
      return !error;
    } catch {
      return false;
    }
  },

  async recordSquadAttendance(memberId: string, didShowUp: boolean): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;
    try {
      const { error } = await supabase.rpc('record_squad_attendance', {
        p_squad_member_id: memberId,
        p_did_show_up: didShowUp
      });
      return !error;
    } catch {
      return false;
    }
  },

  async getAllSquadMessages(): Promise<Record<string, SquadChatMessage[]> | null> {
    if (!isLiveSupabaseConfigured) return null;
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .select('*')
        .not('thread_id', 'is', null)
        .order('created_at', { ascending: true });

      if (error || !data) return null;
      const grouped: Record<string, SquadChatMessage[]> = {};
      for (const msg of data as any[]) {
        if (!msg.thread_id) continue;
        if (!grouped[msg.thread_id]) grouped[msg.thread_id] = [];
        grouped[msg.thread_id].push({
          id: msg.id,
          thread_id: msg.thread_id,
          sender_id: msg.sender_id,
          sender_alias: msg.sender_alias || 'teammate',
          content: msg.content,
          created_at: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
      }
      return grouped;
    } catch {
      return null;
    }
  },

  async sendSquadMessage(params: {
    id?: string;
    threadId: string;
    senderId: string;
    senderAlias: string;
    content: string;
    isSystem?: boolean;
  }): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;
    try {
      const payload: Record<string, any> = {
        thread_id: params.threadId,
        sender_id: params.senderId,
        sender_alias: params.senderAlias,
        content: params.content,
        is_system_message: Boolean(params.isSystem)
      };
      if (params.id) payload.id = params.id;
      const { error } = await supabase.from('direct_messages').insert(payload);
      return !error;
    } catch {
      return false;
    }
  },

  async getSubCommunityRequests(): Promise<SubCommunityRequest[] | null> {
    if (!isLiveSupabaseConfigured) return null;
    try {
      const { data, error } = await supabase
        .from('sub_community_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) return null;
      return data.map((r: any) => ({
        id: r.id,
        title: r.title,
        departmentOrClub: r.department_or_club,
        reason: r.reason,
        requester_alias: r.requester_alias,
        status: r.status,
        created_at: new Date(r.created_at).toLocaleDateString()
      }));
    } catch {
      return null;
    }
  },

  async createSubCommunityRequest(params: {
    id?: string;
    title: string;
    departmentOrClub: string;
    reason: string;
    requesterId: string;
    requesterAlias: string;
  }): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;
    try {
      const payload: Record<string, any> = {
        title: params.title,
        department_or_club: params.departmentOrClub,
        reason: params.reason,
        requester_id: params.requesterId,
        requester_alias: params.requesterAlias,
        status: 'pending'
      };
      if (params.id) payload.id = params.id;
      const { error } = await supabase.from('sub_community_requests').insert(payload);
      return !error;
    } catch {
      return false;
    }
  },

  async approveSubCommunityRequest(req: SubCommunityRequest, adminId: string): Promise<Community | null> {
    if (!isLiveSupabaseConfigured) return null;
    try {
      await supabase
        .from('sub_community_requests')
        .update({ status: 'approved' })
        .eq('id', req.id);

      const slug = req.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const { data, error } = await supabase
        .from('communities')
        .insert({
          slug: `${slug}-${Date.now().toString(36)}`,
          title: req.title,
          description: req.reason,
          icon: 'Building2',
          is_official: false,
          created_by: adminId
        })
        .select()
        .single();

      if (error || !data) return null;
      return {
        id: data.id,
        slug: data.slug,
        title: data.title,
        description: data.description || '',
        icon: data.icon || 'Building2',
        is_official: Boolean(data.is_official),
        member_count: 1
      };
    } catch {
      return null;
    }
  },

  // ==========================================
  // 4. CLASSMATE MATCHER & ICEBREAKER
  // ==========================================
  async fetchActiveMatch(userId: string): Promise<ClassmateMatch | null> {
    if (!isLiveSupabaseConfigured) return null;

    try {
      const { data, error } = await supabase
        .from('classmate_matches')
        .select('*')
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) return null;
      const isUser1 = data.user1_id === userId;
      return {
        id: data.id,
        user1_id: data.user1_id,
        user2_id: data.user2_id,
        matched_alias: 'classmate',
        dept: data.dept,
        batch_year: data.batch_year,
        section: data.section,
        week_date: data.week_date,
        icebreaker_prompt: data.icebreaker_prompt,
        user_answer: isUser1 ? (data.user1_answer || '') : (data.user2_answer || ''),
        peer_answer: isUser1 ? (data.user2_answer || '') : (data.user1_answer || ''),
        is_unlocked: data.status === 'unlocked' || Boolean(data.user1_answer && data.user2_answer),
        user_wants_reveal: isUser1 ? Boolean(data.user1_wants_reveal) : Boolean(data.user2_wants_reveal),
        peer_wants_reveal: isUser1 ? Boolean(data.user2_wants_reveal) : Boolean(data.user1_wants_reveal),
        is_mutually_revealed: Boolean(data.user1_wants_reveal && data.user2_wants_reveal),
      };
    } catch {
      return null;
    }
  },

  async requestCohortMatch(userId: string): Promise<{ success: boolean; message: string; matchId?: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: false, message: 'Connect Supabase backend to pair with live classmates.' };
    }
    try {
      const { data, error } = await supabase.rpc('request_cohort_match', { p_user_id: userId });
      if (error) return { success: false, message: error.message };
      return {
        success: Boolean(data?.success),
        matchId: data?.match_id,
        message: data?.message || 'Cohort match search completed.'
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Matchmaker unavailable.' };
    }
  },

  async submitIcebreakerAnswer(matchId: string, isUser1: boolean, answer: string): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;

    try {
      const field = isUser1 ? 'user1_answer' : 'user2_answer';
      const { error } = await supabase
        .from('classmate_matches')
        .update({ [field]: answer })
        .eq('id', matchId);

      return !error;
    } catch {
      return false;
    }
  },

  async revealMatchIdentity(matchId: string, isUser1: boolean): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;

    try {
      const field = isUser1 ? 'user1_wants_reveal' : 'user2_wants_reveal';
      const { error } = await supabase
        .from('classmate_matches')
        .update({ [field]: true })
        .eq('id', matchId);

      return !error;
    } catch {
      return false;
    }
  },

  async getMatchMessages(matchId: string): Promise<DirectMessage[]> {
    if (!isLiveSupabaseConfigured) return [];
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .select('*')
        .eq('match_id', matchId)
        .order('created_at', { ascending: true });

      if (error || !data) return [];
      return data.map((m: any) => ({
        id: m.id,
        match_id: m.match_id,
        sender_id: m.sender_id,
        sender_alias: m.sender_alias || 'classmate',
        content: m.content,
        is_system: Boolean(m.is_system_message),
        created_at: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }));
    } catch {
      return [];
    }
  },

  async sendMatchMessage(params: {
    id?: string;
    matchId: string;
    senderId: string;
    recipientId: string;
    senderAlias: string;
    content: string;
  }): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;
    try {
      const payload: Record<string, any> = {
        match_id: params.matchId,
        sender_id: params.senderId,
        recipient_id: params.recipientId,
        sender_alias: params.senderAlias,
        content: params.content,
        is_system_message: false
      };
      if (params.id) payload.id = params.id;
      const { error } = await supabase.from('direct_messages').insert(payload);
      return !error;
    } catch {
      return false;
    }
  },

  async getBingoCard(userId: string): Promise<BingoSquare[] | null> {
    if (!isLiveSupabaseConfigured) return null;
    try {
      const weekStart = new Date().toISOString().slice(0, 10).slice(0, 8) + '01';
      const { data, error } = await supabase
        .from('bingo_cards')
        .select('grid_state')
        .eq('user_id', userId)
        .eq('week_start', weekStart)
        .maybeSingle();

      if (error || !data?.grid_state || !Array.isArray(data.grid_state)) return null;
      return data.grid_state as BingoSquare[];
    } catch {
      return null;
    }
  },

  async saveBingoCard(userId: string, squares: BingoSquare[]): Promise<boolean> {
    if (!isLiveSupabaseConfigured) return true;
    try {
      const weekStart = new Date().toISOString().slice(0, 10).slice(0, 8) + '01';
      const completedCells = squares.filter(s => s.is_completed).map(s => s.id);
      const { error } = await supabase
        .from('bingo_cards')
        .upsert({
          user_id: userId,
          week_start: weekStart,
          grid_prompts: squares.map(s => s.prompt),
          grid_state: squares,
          completed_cells: completedCells,
          is_completed: completedCells.length === 9
        }, { onConflict: 'user_id,week_start' });

      return !error;
    } catch {
      return false;
    }
  },

  // ==========================================
  // 5. CAMPUS CREDIT LINE (PHASE 6)
  // ==========================================
  async drawCreditLine(userId: string, amount: number, purpose: string, dueDays: number = 14): Promise<{ success: boolean; message: string; available?: number }> {
    if (!isLiveSupabaseConfigured) {
      return { success: true, message: `Local drawdown of 🪙${amount} for ${purpose} recorded.` };
    }

    try {
      const { data, error } = await supabase.rpc('draw_credit_line', {
        p_user_id: userId,
        p_amount: amount,
        p_purpose: purpose,
        p_due_days: dueDays
      });

      if (error) {
        return { success: false, message: error.message };
      }

      return {
        success: data?.success || false,
        message: data?.message || 'Credit line drawn successfully.',
        available: data?.credit_available
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Credit drawdown failed' };
    }
  },

  async repayCreditLine(userId: string, amount: number): Promise<{ success: boolean; message: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: true, message: `Local repayment of 🪙${amount} recorded (+1.5% Reliability).` };
    }

    try {
      const { data, error } = await supabase.rpc('repay_credit_line', {
        p_user_id: userId,
        p_amount: amount
      });

      if (error) {
        return { success: false, message: error.message };
      }

      return {
        success: data?.success || false,
        message: data?.message || 'Repayment completed successfully.'
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Credit repayment failed' };
    }
  },

  async getCreditTransactions(userId?: string): Promise<CreditTransaction[]> {
    if (!isLiveSupabaseConfigured) return [];

    try {
      let query = supabase
        .from('credit_transactions')
        .select(`
          *,
          profiles(alias)
        `)
        .order('created_at', { ascending: false });

      if (userId) {
        query = query.eq('user_id', userId);
      }

      const { data, error } = await query;
      if (error || !data) return [];

      return data.map((tx: any) => ({
        id: tx.id,
        user_id: tx.user_id,
        user_alias: tx.profiles?.alias || 'student',
        amount: Number(tx.amount),
        type: tx.type,
        purpose: tx.purpose,
        status: tx.status,
        due_date: tx.due_date,
        admin_notes: tx.admin_notes,
        created_at: tx.created_at
      }));
    } catch {
      return [];
    }
  },

  async adminAdjustCreditLimit(adminId: string, targetUserId: string, newLimit: number, reason: string): Promise<{ success: boolean; message: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: true, message: `Local limit adjusted to 🪙${newLimit}` };
    }

    try {
      const { data, error } = await supabase.rpc('admin_adjust_credit_limit', {
        p_admin_id: adminId,
        p_target_user_id: targetUserId,
        p_new_limit: newLimit,
        p_reason: reason
      });

      if (error) return { success: false, message: error.message };
      return { success: data?.success || false, message: data?.message || 'Limit updated' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to adjust credit limit' };
    }
  },

  async recalculateMeritCreditTier(userId: string): Promise<{ success: boolean; trustScore?: number; newLimit?: number; message: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: false, message: 'Live Supabase required for merit audit.' };
    }
    try {
      const { data, error } = await supabase.rpc('recalculate_merit_credit_tier', { p_user_id: userId });
      if (error) return { success: false, message: error.message };
      return {
        success: Boolean(data?.success),
        trustScore: data?.trust_score,
        newLimit: data?.new_limit ? Number(data.new_limit) : undefined,
        message: data?.message || 'Credit tier updated.'
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Merit audit failed.' };
    }
  },

  // ==========================================
  // 6. ATOMIC COINS LEDGER
  // ==========================================
  async getCoinHistory(userId: string): Promise<CoinTransaction[]> {
    if (!isLiveSupabaseConfigured) return [];
    try {
      const { data, error } = await supabase
        .from('coins_ledger')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error || !data) return [];
      return data.map((tx: any) => ({
        id: tx.id,
        user_id: tx.user_id,
        delta: tx.delta,
        balance_after: Number(tx.balance_after),
        tx_type: tx.tx_type,
        description: tx.description || '',
        created_at: new Date(tx.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      }));
    } catch {
      return [];
    }
  },

  async recordCoinTransaction(params: {
    userId: string;
    delta: number;
    txType: string;
    description: string;
  }): Promise<{ success: boolean; newBalance?: number }> {
    if (!isLiveSupabaseConfigured) return { success: true };

    try {
      const { data, error } = await supabase.rpc('append_coin_transaction', {
        p_user_id: params.userId,
        p_delta: params.delta,
        p_tx_type: params.txType,
        p_desc: params.description
      });

      if (error) return { success: false };
      return { success: true, newBalance: data };
    } catch {
      return { success: false };
    }
  },

  // ==========================================
  // 7. COMPETITIVE ARENA & POST-CONNECTION BOUNTIES
  // ==========================================
  async getCampusBounties(): Promise<CampusBounty[]> {
    const DEFAULT_BOUNTIES: CampusBounty[] = [
      {
        id: 'bounty-smart-campus',
        title: 'Saveetha Smart Campus Utility Sprint',
        category: 'build_sprint',
        description: 'Ship a working tool solving a daily SEC campus problem: bus ETA tracker, canteen queue monitor, lab slot booking, or automated attendance analyzer.',
        prize_coins: 400,
        deadline: 'Sunday 11:59 PM',
        min_reliability: 80,
        status: 'active',
        created_by_dept: 'CSE & IT',
        created_at: new Date().toISOString()
      },
      {
        id: 'bounty-ai-iot-24h',
        title: 'Cross-Dept AI + IoT Prototype Clash',
        category: 'hackathon',
        description: 'Form a cross-department locked squad (e.g. CSE + ECE / IOT / MECH) and ship a sensor + ML prototype or live web inference demo.',
        prize_coins: 600,
        deadline: 'This Month',
        min_reliability: 85,
        status: 'active',
        created_by_dept: 'CROSS-DEPT',
        created_at: new Date().toISOString()
      },
      {
        id: 'bounty-dsa-speedrun',
        title: 'Placement DSA & System Design Speedrun',
        category: 'dsa_speedrun',
        description: 'Submit an interactive visualizer, LeetCode 150 pattern tracker, or clean system design walkthrough verified by your study sprint squad.',
        prize_coins: 250,
        deadline: 'Bi-Weekly',
        min_reliability: 75,
        status: 'active',
        created_by_dept: 'ALL SEC',
        created_at: new Date().toISOString()
      },
      {
        id: 'bounty-ieee-blitz',
        title: 'IEEE / Symposium Research Paper Blitz',
        category: 'research',
        description: 'Co-author an abstract + reproducible code repo with a connected teammate for upcoming Saveetha technical symposiums or conferences.',
        prize_coins: 350,
        deadline: 'End of Month',
        min_reliability: 85,
        status: 'active',
        created_by_dept: 'RESEARCH',
        created_at: new Date().toISOString()
      }
    ];

    if (!isLiveSupabaseConfigured) return DEFAULT_BOUNTIES;
    try {
      const { data, error } = await supabase
        .from('campus_bounties')
        .select('*')
        .order('prize_coins', { ascending: false });
      if (error || !data || data.length === 0) return DEFAULT_BOUNTIES;
      return data.map((b: any) => ({
        id: b.id,
        title: b.title,
        category: b.category,
        description: b.description,
        prize_coins: Number(b.prize_coins || 300),
        deadline: b.deadline || 'Open',
        min_reliability: Number(b.min_reliability || 80),
        status: b.status || 'active',
        created_by_dept: b.created_by_dept || 'ALL SEC',
        created_at: b.created_at
      }));
    } catch {
      return DEFAULT_BOUNTIES;
    }
  },

  async getBountySubmissions(): Promise<BountySubmission[]> {
    if (!isLiveSupabaseConfigured) return [];
    try {
      const { data, error } = await supabase
        .from('bounty_submissions')
        .select('*')
        .order('votes_count', { ascending: false })
        .order('created_at', { ascending: false });
      if (error || !data) return [];
      return data.map((s: any) => ({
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
      }));
    } catch {
      return [];
    }
  },

  async submitBountyEntry(params: {
    userId: string;
    bountyId: string;
    projectTitle: string;
    summary: string;
    demoUrl: string;
    squadThreadId?: string | null;
    squadTitle?: string | null;
  }): Promise<{ success: boolean; submission?: BountySubmission; bonusCoins?: number; message: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: false, message: 'Live Supabase required to publish competitive entries.' };
    }
    try {
      const { data, error } = await supabase.rpc('submit_bounty_entry', {
        p_user_id: params.userId,
        p_bounty_id: params.bountyId,
        p_project_title: params.projectTitle,
        p_summary: params.summary,
        p_demo_url: params.demoUrl,
        p_squad_thread_id: params.squadThreadId || null,
        p_squad_title: params.squadTitle || null
      });
      if (error) return { success: false, message: error.message };
      return {
        success: Boolean(data?.success),
        submission: data?.submission,
        bonusCoins: Number(data?.bonus_coins || 0),
        message: data?.message || 'Submission recorded!'
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to submit entry.' };
    }
  },

  async upvoteBountyEntry(userId: string, submissionId: string): Promise<{ success: boolean; votesCount?: number; message: string }> {
    if (!isLiveSupabaseConfigured) {
      return { success: false, message: 'Live Supabase required to vote.' };
    }
    try {
      const { data, error } = await supabase.rpc('upvote_bounty_entry', {
        p_user_id: userId,
        p_submission_id: submissionId
      });
      if (error) return { success: false, message: error.message };
      return {
        success: Boolean(data?.success),
        votesCount: data?.votes_count !== undefined ? Number(data.votes_count) : undefined,
        message: data?.message || 'Vote recorded!'
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Vote failed.' };
    }
  }
};
