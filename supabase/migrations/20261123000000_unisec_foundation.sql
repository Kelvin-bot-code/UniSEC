-- ==============================================================================
-- UniSEC Master PostgreSQL Foundation Schema (Phases 1 - 6)
-- Target Stack: Supabase / Neon (Free PostgreSQL Tier)
-- Features: Reg-No Validation, Alias-First Privacy, Contextual Name Reveal, 
--           Peer-Vouching Graph, Intent Thread Engine, Atomic Coins Ledger, 
--           Classmate Matcher, and Behavioral Trust Score Engine.
-- ==============================================================================

-- 1. EXTENSIONS & PREREQUISITES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. CUSTOM TYPES & ENUMS
CREATE TYPE intent_type_enum AS ENUM (
    'looking_for_team',
    'pitching_idea',
    'study_partner',
    'ride_split'
);

CREATE TYPE thread_status_enum AS ENUM (
    'open',
    'squad_full',
    'completed',
    'archived'
);

CREATE TYPE squad_member_status_enum AS ENUM (
    'applied',
    'accepted',
    'rejected',
    'left'
);

CREATE TYPE match_status_enum AS ENUM (
    'pending_answers',
    'unlocked',
    'expired'
);

CREATE TYPE coin_tx_type_enum AS ENUM (
    'match_reward',
    'squad_complete',
    'bingo_scan',
    'streak_bonus',
    'avatar_cosmetic',
    'thread_boost',
    'game_stake_lock',
    'game_stake_win',
    'game_stake_refund'
);

CREATE TYPE badge_type_enum AS ENUM (
    'icebreaker',
    'zero_ghosting',
    'hackathon_finalist',
    'bingo_master',
    'squad_leader'
);

-- ==============================================================================
-- 3. CORE USER & PROFILE TABLES (Dual-Layer Privacy Model)
-- ==============================================================================

CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    -- Private & Identity-locked fields (Hidden from public by RLS)
    reg_no VARCHAR(32) NOT NULL UNIQUE,
    legal_name VARCHAR(120) NOT NULL,
    
    -- Public Alias & Cohort fields
    alias VARCHAR(40) NOT NULL UNIQUE,
    dept VARCHAR(16) NOT NULL,         -- Extracted from Reg No (e.g., 'CSE', 'ECE', 'MECH', 'AIDS')
    batch_year INT NOT NULL,           -- Extracted from Reg No (e.g., 2028)
    section VARCHAR(8) NOT NULL,       -- Extracted from Reg No (e.g., 'A', 'B', '1', '2')
    
    -- Trust & Verification status
    is_verified BOOLEAN DEFAULT FALSE,
    vouch_tokens_available INT DEFAULT 0,
    reliability_score NUMERIC(5,2) DEFAULT 100.00 CHECK (reliability_score >= 0.00 AND reliability_score <= 100.00),
    coin_balance BIGINT DEFAULT 100 CHECK (coin_balance >= 0),
    weekly_streak INT DEFAULT 0,
    last_interaction_at TIMESTAMPTZ,
    
    -- Client-side QR Passport Rotating Salt
    qr_passport_salt UUID DEFAULT gen_random_uuid(),
    
    -- Metadata
    avatar_url TEXT,
    bio TEXT,
    skills TEXT[] DEFAULT '{}',
    interests TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. REGISTER NUMBER PARSER FUNCTION & TRIGGER
-- Standard University Pattern Parser (Configurable / Extensible regex):
-- Example parses format: [2-digit year][3-letter dept][1-letter section][3-digit roll]
-- e.g. '24CSE01A042' -> Year 2028 graduation (2024 join + 4), Dept CSE, Section A
CREATE OR REPLACE FUNCTION parse_and_lock_reg_no()
RETURNS TRIGGER AS $$
DECLARE
    v_clean_reg VARCHAR(32);
    v_dept VARCHAR(16);
    v_year_prefix INT;
    v_grad_year INT;
    v_section VARCHAR(8);
BEGIN
    v_clean_reg := UPPER(TRIM(NEW.reg_no));
    NEW.reg_no := v_clean_reg;

    -- Standard Pattern Check: e.g. 24CSE_A_001 or RA2411003010xxx
    -- Flexible parser handling both 2-digit prefix + Department or alphanumeric standard
    -- Pattern 0: Saveetha Engineering College (2122) 12-digit format
    IF v_clean_reg ~ '^2122[0-9]{8}$' THEN
        v_year_prefix := SUBSTRING(v_clean_reg FROM '^2122([0-9]{2})')::INT;
        v_grad_year := 2000 + v_year_prefix + 4;
        v_dept := CASE SUBSTRING(v_clean_reg FROM 7 FOR 2)
            WHEN '02' THEN 'BME'
            WHEN '03' THEN 'CIVIL'
            WHEN '04' THEN 'CSE'
            WHEN '05' THEN 'EEE'
            WHEN '06' THEN 'ECE'
            WHEN '07' THEN 'EIE'
            WHEN '08' THEN 'MECH'
            WHEN '09' THEN 'MDE'
            WHEN '10' THEN 'IT'
            WHEN '11' THEN 'AIDS'
            WHEN '21' THEN 'CHEM'
            WHEN '22' THEN 'AIML'
            WHEN '23' THEN 'CYBER'
            WHEN '24' THEN 'IOT'
            WHEN '25' THEN 'AGRI'
            ELSE 'CSE'
        END;
        v_section := CASE 
            WHEN SUBSTRING(v_clean_reg FROM 9 FOR 4)::INT <= 65 THEN 'A'
            WHEN SUBSTRING(v_clean_reg FROM 9 FOR 4)::INT <= 130 THEN 'B'
            WHEN SUBSTRING(v_clean_reg FROM 9 FOR 4)::INT <= 195 THEN 'C'
            ELSE 'D'
        END;
    ELSIF v_clean_reg ~ '^[0-9]{2}[A-Z]{2,4}[0-9]{1,2}[A-Z]{1}[0-9]{3,}$' THEN
        -- Regex matches: 24 (Year) + CSE (Dept) + 01 (Semester/Code) + A (Section) + 042 (Roll)
        v_year_prefix := SUBSTRING(v_clean_reg FROM '^([0-9]{2})')::INT;
        v_dept := SUBSTRING(v_clean_reg FROM '^[0-9]{2}([A-Z]{2,4})');
        v_section := SUBSTRING(v_clean_reg FROM '^[0-9]{2}[A-Z]{2,4}[0-9]{1,2}([A-Z]{1})');
        v_grad_year := 2000 + v_year_prefix + 4;
    ELSIF v_clean_reg ~ '^RA[0-9]{13}$' THEN
        -- SRM / Standard University 15-char Reg No pattern
        v_year_prefix := SUBSTRING(v_clean_reg FROM '^RA([0-9]{2})')::INT;
        v_grad_year := 2000 + v_year_prefix + 4;
        -- Map department code from digits (e.g. 11003 = CSE)
        v_dept := CASE SUBSTRING(v_clean_reg FROM 5 FOR 5)
            WHEN '11003' THEN 'CSE'
            WHEN '11004' THEN 'ECE'
            WHEN '11005' THEN 'MECH'
            WHEN '11008' THEN 'AIDS'
            ELSE 'GEN'
        END;
        v_section := 'A';
    ELSE
        -- Fallback validation rule: must have at least 6 alphanumeric characters
        IF LENGTH(v_clean_reg) < 6 THEN
            RAISE EXCEPTION 'Invalid university Register Number format: %', v_clean_reg;
        END IF;
        -- Default extraction if non-standard
        v_grad_year := EXTRACT(YEAR FROM NOW())::INT + 3;
        v_dept := COALESCE(NEW.dept, 'CSE');
        v_section := COALESCE(NEW.section, 'A');
    END IF;

    -- Lock parsed fields into record
    NEW.dept := v_dept;
    NEW.batch_year := v_grad_year;
    NEW.section := v_section;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_parse_and_lock_reg_no
BEFORE INSERT ON profiles
FOR EACH ROW
EXECUTE FUNCTION parse_and_lock_reg_no();

-- ==============================================================================
-- 5. PEER VOUCHING GRAPH ("Chain of Trust")
-- ==============================================================================

CREATE TABLE vouches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    voucher_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    vouchee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_vouch_pair UNIQUE (voucher_id, vouchee_id),
    CONSTRAINT no_self_vouch CHECK (voucher_id <> vouchee_id)
);

CREATE OR REPLACE FUNCTION process_peer_vouch()
RETURNS TRIGGER AS $$
DECLARE
    v_tokens INT;
    v_voucher_verified BOOLEAN;
BEGIN
    SELECT is_verified, vouch_tokens_available 
    INTO v_voucher_verified, v_tokens
    FROM profiles WHERE id = NEW.voucher_id;

    IF NOT v_voucher_verified THEN
        RAISE EXCEPTION 'Only verified students can vouch for peers.';
    END IF;

    IF v_tokens <= 0 THEN
        RAISE EXCEPTION 'No vouch tokens remaining.';
    END IF;

    -- Deduct token from voucher
    UPDATE profiles 
    SET vouch_tokens_available = vouch_tokens_available - 1
    WHERE id = NEW.voucher_id;

    -- Verify vouchee and gift initial vouch tokens
    UPDATE profiles 
    SET is_verified = TRUE,
        vouch_tokens_available = vouch_tokens_available + 3
    WHERE id = NEW.vouchee_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_process_peer_vouch
AFTER INSERT ON vouches
FOR EACH ROW
EXECUTE FUNCTION process_peer_vouch();

-- ==============================================================================
-- 6. COMMUNITIES & STRUCTURED INTENT THREADS
-- ==============================================================================

CREATE TABLE communities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(32) DEFAULT 'Sparkles',
    is_official BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed Initial 5 Mindset Communities
INSERT INTO communities (slug, title, description, icon) VALUES
('hackathons-buildathons', 'Hackathons & Buildathons', 'Sprint teams, ideation, and builder squads.', 'Rocket'),
('side-projects-startups', 'Side Projects & Startups', 'Find co-founders, designers, and early adopters.', 'Briefcase'),
('tech-ai-gaming', 'Tech, AI & Gaming', 'Deep learning discussions, open-source, and e-sports.', 'Cpu'),
('study-exam-sprints', 'Study & Exam Sprints', 'Last-minute semester prep, notes, and focus groups.', 'BookOpen'),
('rides-campus-events', 'Rides & Campus Events', 'Split cabs, airport shuttles, and event meetups.', 'Car')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    creator_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    intent_type intent_type_enum NOT NULL,
    total_slots INT NOT NULL DEFAULT 4 CHECK (total_slots >= 2 AND total_slots <= 12),
    filled_slots INT NOT NULL DEFAULT 1 CHECK (filled_slots <= total_slots),
    event_date TIMESTAMPTZ,
    deadline TIMESTAMPTZ NOT NULL,
    skill_tags TEXT[] DEFAULT '{}',
    status thread_status_enum DEFAULT 'open',
    is_boosted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE squad_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    pitch VARCHAR(280),
    status squad_member_status_enum DEFAULT 'applied',
    showed_up BOOLEAN DEFAULT NULL, -- Verified post-event
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_squad_application UNIQUE (thread_id, user_id)
);

-- Squad Member Count and Auto Lock-in
CREATE OR REPLACE FUNCTION update_squad_state()
RETURNS TRIGGER AS $$
DECLARE
    v_accepted_count INT;
    v_total_slots INT;
BEGIN
    SELECT COUNT(*) INTO v_accepted_count 
    FROM squad_members 
    WHERE thread_id = NEW.thread_id AND status = 'accepted';

    -- Note: Creator counts as 1 slot
    v_accepted_count := v_accepted_count + 1;

    SELECT total_slots INTO v_total_slots 
    FROM threads WHERE id = NEW.thread_id;

    UPDATE threads 
    SET filled_slots = v_accepted_count,
        status = CASE WHEN v_accepted_count >= v_total_slots THEN 'squad_full'::thread_status_enum ELSE status END
    WHERE id = NEW.thread_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_squad_state
AFTER INSERT OR UPDATE OF status ON squad_members
FOR EACH ROW
EXECUTE FUNCTION update_squad_state();

-- Post-Event Anti-Ghosting & Reliability Score Engine
CREATE OR REPLACE FUNCTION record_squad_attendance(
    p_squad_member_id UUID,
    p_did_show_up BOOLEAN
)
RETURNS VOID AS $$
DECLARE
    v_user_id UUID;
    v_thread_id UUID;
BEGIN
    SELECT user_id, thread_id INTO v_user_id, v_thread_id
    FROM squad_members WHERE id = p_squad_member_id;

    UPDATE squad_members 
    SET showed_up = p_did_show_up 
    WHERE id = p_squad_member_id;

    IF p_did_show_up THEN
        -- Reward reliability score + 25 Coins
        UPDATE profiles 
        SET reliability_score = LEAST(100.00, reliability_score + 1.50)
        WHERE id = v_user_id;

        PERFORM append_coin_transaction(
            v_user_id, 
            25, 
            'squad_complete'::coin_tx_type_enum, 
            v_thread_id, 
            'Squad participation confirmed'
        );
    ELSE
        -- Penalize reliability score visibly
        UPDATE profiles 
        SET reliability_score = GREATEST(0.00, reliability_score - 10.00)
        WHERE id = v_user_id;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- 7. CLASSMATE MATCHER & DIRECT MESSAGING (Mutual Reveal)
-- ==============================================================================

CREATE TABLE classmate_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user1_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    user2_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    dept VARCHAR(16) NOT NULL,
    batch_year INT NOT NULL,
    section VARCHAR(8) NOT NULL,
    week_date DATE NOT NULL,
    icebreaker_prompt TEXT NOT NULL,
    user1_answer TEXT,
    user2_answer TEXT,
    status match_status_enum DEFAULT 'pending_answers',
    -- Double Opt-In Name Reveal flags
    user1_wants_reveal BOOLEAN DEFAULT FALSE,
    user2_wants_reveal BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_match_pair_week UNIQUE (user1_id, user2_id, week_date),
    CONSTRAINT match_different_users CHECK (user1_id <> user2_id)
);

CREATE TABLE direct_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    recipient_id UUID REFERENCES profiles(id) ON DELETE CASCADE, -- NULL for Squad group chat
    thread_id UUID REFERENCES threads(id) ON DELETE CASCADE,      -- Set for Squad chat
    match_id UUID REFERENCES classmate_matches(id) ON DELETE CASCADE, -- Set for Classmate Match chat
    content TEXT NOT NULL,
    is_system_message BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT dm_destination_check CHECK (
        (recipient_id IS NOT NULL AND thread_id IS NULL) OR 
        (recipient_id IS NULL AND thread_id IS NOT NULL) OR
        (match_id IS NOT NULL)
    )
);

-- Automatic Unlock & 100 Coin Reward Trigger for Classmate Match
CREATE OR REPLACE FUNCTION check_and_unlock_match()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.user1_answer IS NOT NULL AND NEW.user2_answer IS NOT NULL AND OLD.status = 'pending_answers' THEN
        NEW.status := 'unlocked';
        
        -- Credit 100 Coins to both matched classmates
        PERFORM append_coin_transaction(NEW.user1_id, 100, 'match_reward'::coin_tx_type_enum, NEW.id, 'Weekly Classmate Icebreaker Unlocked');
        PERFORM append_coin_transaction(NEW.user2_id, 100, 'match_reward'::coin_tx_type_enum, NEW.id, 'Weekly Classmate Icebreaker Unlocked');
        
        -- Insert pinned greeting in DM
        INSERT INTO direct_messages (sender_id, recipient_id, match_id, content, is_system_message)
        VALUES 
        (NEW.user1_id, NEW.user2_id, NEW.id, '🎉 Answers unlocked! Start chatting below.', TRUE);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_check_and_unlock_match
BEFORE UPDATE OF user1_answer, user2_answer ON classmate_matches
FOR EACH ROW
EXECUTE FUNCTION check_and_unlock_match();

-- ==============================================================================
-- 8. CAMPUS QR BINGO (In-Person Real-World Icebreaker)
-- ==============================================================================

CREATE TABLE bingo_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    week_start DATE NOT NULL,
    grid_prompts JSONB NOT NULL, -- 3x3 array of prompt targets
    completed_cells INT[] DEFAULT '{}', -- Indices 0..8
    is_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_weekly_bingo UNIQUE (user_id, week_start)
);

CREATE TABLE bingo_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scanner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    scanned_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    bingo_card_id UUID NOT NULL REFERENCES bingo_cards(id) ON DELETE CASCADE,
    grid_index INT NOT NULL CHECK (grid_index >= 0 AND grid_index <= 8),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT no_self_scan CHECK (scanner_id <> scanned_id)
);

-- ==============================================================================
-- 9. ATOMIC COINS LEDGER & BADGES
-- ==============================================================================

CREATE TABLE coins_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    delta INT NOT NULL,
    balance_after BIGINT NOT NULL,
    tx_type coin_tx_type_enum NOT NULL,
    reference_id UUID,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION append_coin_transaction(
    p_user_id UUID,
    p_delta INT,
    p_tx_type coin_tx_type_enum,
    p_ref_id UUID DEFAULT NULL,
    p_desc TEXT DEFAULT NULL
)
RETURNS BIGINT AS $$
DECLARE
    v_current_balance BIGINT;
    v_new_balance BIGINT;
BEGIN
    SELECT coin_balance INTO v_current_balance
    FROM profiles WHERE id = p_user_id
    FOR UPDATE; -- Row-level lock prevents race conditions

    v_new_balance := v_current_balance + p_delta;
    IF v_new_balance < 0 THEN
        RAISE EXCEPTION 'Insufficient Coin Balance. Current: %, Requested delta: %', v_current_balance, p_delta;
    END IF;

    UPDATE profiles SET coin_balance = v_new_balance WHERE id = p_user_id;

    INSERT INTO coins_ledger (user_id, delta, balance_after, tx_type, reference_id, description)
    VALUES (p_user_id, p_delta, v_new_balance, p_tx_type, p_ref_id, p_desc);

    RETURN v_new_balance;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE badges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    badge_type badge_type_enum NOT NULL,
    is_pinned BOOLEAN DEFAULT FALSE,
    awarded_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_user_badge UNIQUE (user_id, badge_type)
);

-- ==============================================================================
-- 10. GAME STAKES ESCROW (Phase 5 Anime World Tables)
-- ==============================================================================

CREATE TABLE game_stake_escrow (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code VARCHAR(8) NOT NULL,
    game_title VARCHAR(32) NOT NULL,
    stake_per_player INT NOT NULL CHECK (stake_per_player > 0),
    total_pot INT NOT NULL,
    host_id UUID NOT NULL REFERENCES profiles(id),
    participants UUID[] NOT NULL,
    winner_id UUID REFERENCES profiles(id),
    status VARCHAR(20) DEFAULT 'locked' CHECK (status IN ('locked', 'settled', 'refunded')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 11. DUAL-LAYER PRIVACY VIEWS & ROW-LEVEL SECURITY (RLS)
-- ==============================================================================

-- Enable RLS on all sensitive tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vouches ENABLE ROW LEVEL SECURITY;
ALTER TABLE threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE squad_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE classmate_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE bingo_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE coins_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE badges ENABLE ROW LEVEL SECURITY;

-- SECURE PUBLIC VIEW: Strips legal_name and full Reg No completely
CREATE OR REPLACE VIEW public_profiles AS
SELECT 
    p.id,
    p.alias,
    CONCAT(p.dept, ' ''', SUBSTRING(p.batch_year::TEXT FROM 3 FOR 2)) AS cohort_tag,
    p.dept,
    p.batch_year,
    p.is_verified,
    p.reliability_score,
    p.weekly_streak,
    p.avatar_url,
    p.bio,
    p.skills,
    p.interests,
    ARRAY(
        SELECT b.badge_type::TEXT 
        FROM badges b 
        WHERE b.user_id = p.id AND b.is_pinned = TRUE 
        LIMIT 3
    ) AS pinned_badges
FROM profiles p;

-- Helper Function: Check if user A and user B have unlocked real identity
CREATE OR REPLACE FUNCTION can_view_real_identity(p_target_id UUID, p_viewer_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    -- Self always sees self
    IF p_target_id = p_viewer_id THEN
        RETURN TRUE;
    END IF;

    -- Case 1: Locked squad teammates
    IF EXISTS (
        SELECT 1 
        FROM squad_members sm1
        JOIN squad_members sm2 ON sm1.thread_id = sm2.thread_id
        JOIN threads t ON sm1.thread_id = t.id
        WHERE sm1.user_id = p_viewer_id 
          AND sm2.user_id = p_target_id
          AND sm1.status = 'accepted'
          AND sm2.status = 'accepted'
          AND t.status IN ('squad_full', 'completed')
    ) THEN
        RETURN TRUE;
    END IF;

    -- Case 2: Double-Opt-In Classmate Match Reveal
    IF EXISTS (
        SELECT 1 
        FROM classmate_matches cm
        WHERE ((cm.user1_id = p_viewer_id AND cm.user2_id = p_target_id)
            OR (cm.user2_id = p_viewer_id AND cm.user1_id = p_target_id))
          AND cm.user1_wants_reveal = TRUE 
          AND cm.user2_wants_reveal = TRUE
    ) THEN
        RETURN TRUE;
    END IF;

    -- Case 3: Campus QR Bingo Scanned Friends
    IF EXISTS (
        SELECT 1 
        FROM bingo_scans bs
        WHERE (bs.scanner_id = p_viewer_id AND bs.scanned_id = p_target_id)
           OR (bs.scanner_id = p_target_id AND bs.scanned_id = p_viewer_id)
    ) THEN
        RETURN TRUE;
    END IF;

    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS POLICIES FOR PROFILES
CREATE POLICY profiles_select_own ON profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY profiles_select_authorized ON profiles
    FOR SELECT USING (can_view_real_identity(id, auth.uid()));

CREATE POLICY profiles_update_own ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- RLS POLICIES FOR THREADS & SQUADS
CREATE POLICY threads_read_public ON threads
    FOR SELECT USING (TRUE);

CREATE POLICY threads_insert_verified ON threads
    FOR INSERT WITH CHECK (
        auth.uid() = creator_id AND 
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_verified = TRUE)
    );

CREATE POLICY squad_members_read ON squad_members
    FOR SELECT USING (TRUE);

CREATE POLICY squad_members_apply ON squad_members
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- RLS POLICIES FOR MESSAGING
CREATE POLICY dm_participants_read ON direct_messages
    FOR SELECT USING (
        auth.uid() = sender_id OR 
        auth.uid() = recipient_id OR
        (thread_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM squad_members sm 
            WHERE sm.thread_id = direct_messages.thread_id 
              AND sm.user_id = auth.uid() 
              AND sm.status = 'accepted'
        )) OR
        (match_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM classmate_matches cm 
            WHERE cm.id = direct_messages.match_id 
              AND (cm.user1_id = auth.uid() OR cm.user2_id = auth.uid())
        ))
    );

CREATE POLICY dm_participants_send ON direct_messages
    FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- RLS POLICIES FOR COIN LEDGER
CREATE POLICY coins_ledger_own ON coins_ledger
    FOR SELECT USING (auth.uid() = user_id);

-- ==============================================================================
-- 12. DEPARTMENT WARS LEADERBOARD VIEW (Phase 4)
-- ==============================================================================

CREATE OR REPLACE VIEW department_wars_leaderboard AS
SELECT 
    dept,
    COUNT(id) AS total_students,
    SUM(coin_balance) AS total_coins,
    AVG(reliability_score) AS avg_reliability,
    SUM(weekly_streak) AS streak_aggregate
FROM profiles
WHERE is_verified = TRUE
GROUP BY dept
ORDER BY total_coins DESC;
