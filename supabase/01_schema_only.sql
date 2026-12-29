-- ==============================================================================
-- UniSEC Master PostgreSQL Setup Script (01_schema_only.sql)
-- Small, fast, idempotent schema script (< 30 KB) — runs cleanly in Supabase SQL Editor!
-- After running this, optionally import `supabase/students_directory.csv` into `student_directory`.
-- ==============================================================================

-- 1. EXTENSIONS & PREREQUISITES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. CUSTOM TYPES & ENUMS (Safe re-runnable blocks)
DO $$ BEGIN CREATE TYPE intent_type_enum AS ENUM ('looking_for_team', 'pitching_idea', 'study_partner', 'ride_split'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE thread_status_enum AS ENUM ('open', 'squad_full', 'completed', 'archived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE squad_member_status_enum AS ENUM ('applied', 'accepted', 'rejected', 'left'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE match_status_enum AS ENUM ('pending_answers', 'unlocked', 'expired'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE coin_tx_type_enum AS ENUM ('match_reward', 'squad_complete', 'bingo_scan', 'streak_bonus', 'avatar_cosmetic', 'thread_boost', 'game_stake_lock', 'game_stake_win', 'game_stake_refund'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE badge_type_enum AS ENUM ('icebreaker', 'zero_ghosting', 'hackathon_finalist', 'bingo_master', 'squad_leader'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ==============================================================================
-- 3. OFFICIAL SAVEETHA STUDENT DIRECTORY (5,040 Pre-Verified Records)
-- Import `supabase/students_directory.csv` via Table Editor -> Import data from CSV
-- ==============================================================================

CREATE TABLE IF NOT EXISTS student_directory (
    reg_no VARCHAR(32) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    dept VARCHAR(16) NOT NULL,
    year VARCHAR(8) NOT NULL,
    ref_no VARCHAR(32) DEFAULT ''
);

ALTER TABLE student_directory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "student_directory_read_all" ON student_directory;
CREATE POLICY "student_directory_read_all" ON student_directory FOR SELECT USING (TRUE);

-- ==============================================================================
-- 4. CORE USER & PROFILE TABLES (Dual-Layer Privacy + Roles + Credit Lines)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    reg_no VARCHAR(32) NOT NULL UNIQUE,
    legal_name VARCHAR(120) NOT NULL,
    auth_email VARCHAR(160),
    alias VARCHAR(40) NOT NULL UNIQUE,
    dept VARCHAR(16) NOT NULL DEFAULT 'CSE',
    batch_year INT NOT NULL DEFAULT 2028,
    section VARCHAR(8) NOT NULL DEFAULT 'A',
    role VARCHAR(20) DEFAULT 'student' CHECK (role IN ('student', 'admin', 'dept_rep', 'proctor')),
    credit_limit NUMERIC(10,2) DEFAULT 1000.00 CHECK (credit_limit >= 0),
    credit_used NUMERIC(10,2) DEFAULT 0.00 CHECK (credit_used >= 0),
    credit_status VARCHAR(20) DEFAULT 'good_standing' CHECK (credit_status IN ('good_standing', 'drawdown_active', 'frozen')),
    is_verified BOOLEAN DEFAULT TRUE,
    vouch_tokens_available INT DEFAULT 3,
    reliability_score NUMERIC(5,2) DEFAULT 100.00 CHECK (reliability_score >= 0.00 AND reliability_score <= 100.00),
    coin_balance BIGINT DEFAULT 200 CHECK (coin_balance >= 0),
    weekly_streak INT DEFAULT 1,
    last_interaction_at TIMESTAMPTZ,
    qr_passport_salt UUID DEFAULT gen_random_uuid(),
    avatar_url TEXT,
    bio TEXT,
    skills TEXT[] DEFAULT '{}',
    interests TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Register Number Parser Function & Trigger (Saveetha 12-digit 2122... + legacy formats)
CREATE OR REPLACE FUNCTION parse_and_lock_reg_no()
RETURNS TRIGGER AS $$
DECLARE
    v_clean_reg VARCHAR(32);
    v_dept VARCHAR(16);
    v_year_prefix INT;
    v_grad_year INT;
    v_roll INT;
    v_section VARCHAR(8);
BEGIN
    v_clean_reg := UPPER(TRIM(NEW.reg_no));
    NEW.reg_no := v_clean_reg;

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
        v_roll := SUBSTRING(v_clean_reg FROM 9 FOR 4)::INT;
        v_section := CASE 
            WHEN v_roll > 1000 THEN 'LE'
            WHEN v_roll <= 65 THEN 'A'
            WHEN v_roll <= 130 THEN 'B'
            WHEN v_roll <= 195 THEN 'C'
            ELSE 'D'
        END;
    ELSIF v_clean_reg ~ '^[0-9]{2}[A-Z]{2,4}[0-9]{1,2}[A-Z]{1}[0-9]{3,}$' THEN
        v_year_prefix := SUBSTRING(v_clean_reg FROM '^([0-9]{2})')::INT;
        v_dept := SUBSTRING(v_clean_reg FROM '^[0-9]{2}([A-Z]{2,4})');
        v_section := SUBSTRING(v_clean_reg FROM '^[0-9]{2}[A-Z]{2,4}[0-9]{1,2}([A-Z]{1})');
        v_grad_year := 2000 + v_year_prefix + 4;
    ELSE
        IF LENGTH(v_clean_reg) < 6 THEN
            RAISE EXCEPTION 'Invalid university Register Number format: %', v_clean_reg;
        END IF;
        v_grad_year := COALESCE(NEW.batch_year, EXTRACT(YEAR FROM NOW())::INT + 3);
        v_dept := COALESCE(NEW.dept, 'CSE');
        v_section := COALESCE(NEW.section, 'A');
    END IF;

    NEW.dept := v_dept;
    NEW.batch_year := v_grad_year;
    NEW.section := v_section;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_parse_and_lock_reg_no ON profiles;
CREATE TRIGGER trg_parse_and_lock_reg_no
BEFORE INSERT ON profiles
FOR EACH ROW
EXECUTE FUNCTION parse_and_lock_reg_no();

-- Helper RPC to resolve email during login by Reg No or @alias without exposing legal_name
CREATE OR REPLACE FUNCTION resolve_login_email(p_identifier TEXT)
RETURNS TEXT AS $$
DECLARE
    v_email TEXT;
    v_alias TEXT;
BEGIN
    SELECT COALESCE(auth_email, alias || '@saveetha.ac.in')
    INTO v_email
    FROM profiles
    WHERE LOWER(alias) = LOWER(TRIM(p_identifier))
       OR UPPER(reg_no) = UPPER(TRIM(p_identifier))
    LIMIT 1;

    RETURN v_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 5. PEER VOUCHING GRAPH ("Chain of Trust")
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vouches (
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
    SELECT is_verified, vouch_tokens_available INTO v_voucher_verified, v_tokens
    FROM profiles WHERE id = NEW.voucher_id;

    IF NOT v_voucher_verified THEN
        RAISE EXCEPTION 'Only verified students can vouch for peers.';
    END IF;
    IF v_tokens <= 0 THEN
        RAISE EXCEPTION 'No vouch tokens remaining.';
    END IF;

    UPDATE profiles SET vouch_tokens_available = vouch_tokens_available - 1 WHERE id = NEW.voucher_id;
    UPDATE profiles SET is_verified = TRUE, vouch_tokens_available = vouch_tokens_available + 3 WHERE id = NEW.vouchee_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_process_peer_vouch ON vouches;
CREATE TRIGGER trg_process_peer_vouch
AFTER INSERT ON vouches
FOR EACH ROW
EXECUTE FUNCTION process_peer_vouch();

CREATE OR REPLACE FUNCTION vouch_for_peer_by_alias(p_voucher_id UUID, p_target_alias TEXT)
RETURNS JSONB AS $$
DECLARE
    v_target_id UUID;
BEGIN
    SELECT id INTO v_target_id FROM profiles WHERE LOWER(alias) = LOWER(TRIM(p_target_alias)) LIMIT 1;
    IF v_target_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'Target student @alias not found.');
    END IF;
    INSERT INTO vouches (voucher_id, vouchee_id) VALUES (p_voucher_id, v_target_id);
    RETURN jsonb_build_object('success', true, 'message', 'Peer vouch recorded on ledger!');
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 6. COMMUNITIES, THREADS & SQUAD ENGINE
-- ==============================================================================

CREATE TABLE IF NOT EXISTS communities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(32) DEFAULT 'Sparkles',
    is_official BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO communities (slug, title, description, icon) VALUES
('hackathons-buildathons', 'Hackathons & Buildathons', 'Sprint teams, ideation, and builder squads.', 'Rocket'),
('side-projects-startups', 'Side Projects & Startups', 'Find co-founders, designers, and early adopters.', 'Briefcase'),
('tech-ai-gaming', 'Tech, AI & Gaming', 'Deep learning discussions, open-source, and e-sports.', 'Cpu'),
('study-exam-sprints', 'Study & Exam Sprints', 'Last-minute semester prep, notes, and focus groups.', 'BookOpen'),
('rides-campus-events', 'Rides & Campus Events', 'Split cabs, airport shuttles, and event meetups.', 'Car')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    creator_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    creator_alias VARCHAR(40),
    creator_cohort VARCHAR(40),
    creator_reliability NUMERIC(5,2) DEFAULT 98.00,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    intent_type intent_type_enum NOT NULL,
    total_slots INT NOT NULL DEFAULT 4 CHECK (total_slots >= 2 AND total_slots <= 12),
    filled_slots INT NOT NULL DEFAULT 1 CHECK (filled_slots <= total_slots),
    event_date TIMESTAMPTZ,
    deadline TEXT NOT NULL DEFAULT 'In 3 days',
    skill_tags TEXT[] DEFAULT '{}',
    status thread_status_enum DEFAULT 'open',
    is_boosted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS squad_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    user_alias VARCHAR(40),
    user_cohort VARCHAR(40),
    user_reliability NUMERIC(5,2) DEFAULT 100.00,
    pitch VARCHAR(280),
    status squad_member_status_enum DEFAULT 'applied',
    showed_up BOOLEAN DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_squad_application UNIQUE (thread_id, user_id)
);

CREATE OR REPLACE FUNCTION update_squad_state()
RETURNS TRIGGER AS $$
DECLARE
    v_accepted_count INT;
    v_total_slots INT;
BEGIN
    SELECT COUNT(*) INTO v_accepted_count FROM squad_members WHERE thread_id = NEW.thread_id AND status = 'accepted';
    v_accepted_count := v_accepted_count + 1;
    SELECT total_slots INTO v_total_slots FROM threads WHERE id = NEW.thread_id;
    UPDATE threads 
    SET filled_slots = LEAST(v_accepted_count, v_total_slots),
        status = CASE WHEN v_accepted_count >= v_total_slots THEN 'squad_full'::thread_status_enum ELSE status END
    WHERE id = NEW.thread_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_squad_state ON squad_members;
CREATE TRIGGER trg_update_squad_state
AFTER INSERT OR UPDATE OF status ON squad_members
FOR EACH ROW
EXECUTE FUNCTION update_squad_state();

-- ==============================================================================
-- 7. CLASSMATE MATCHER, DIRECT MESSAGES, BINGO, COINS & BADGES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS classmate_matches (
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
    user1_wants_reveal BOOLEAN DEFAULT FALSE,
    user2_wants_reveal BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_match_pair_week UNIQUE (user1_id, user2_id, week_date),
    CONSTRAINT match_different_users CHECK (user1_id <> user2_id)
);

CREATE TABLE IF NOT EXISTS direct_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    recipient_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    thread_id UUID REFERENCES threads(id) ON DELETE CASCADE,
    match_id UUID REFERENCES classmate_matches(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_system_message BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bingo_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    week_start DATE NOT NULL,
    grid_prompts JSONB NOT NULL,
    completed_cells INT[] DEFAULT '{}',
    is_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_weekly_bingo UNIQUE (user_id, week_start)
);

CREATE TABLE IF NOT EXISTS bingo_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scanner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    scanned_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    bingo_card_id UUID NOT NULL REFERENCES bingo_cards(id) ON DELETE CASCADE,
    grid_index INT NOT NULL CHECK (grid_index >= 0 AND grid_index <= 8),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT no_self_scan CHECK (scanner_id <> scanned_id)
);

CREATE TABLE IF NOT EXISTS coins_ledger (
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
    SELECT coin_balance INTO v_current_balance FROM profiles WHERE id = p_user_id FOR UPDATE;
    v_new_balance := v_current_balance + p_delta;
    IF v_new_balance < 0 THEN
        RAISE EXCEPTION 'Insufficient Coin Balance. Current: %, Requested delta: %', v_current_balance, p_delta;
    END IF;
    UPDATE profiles SET coin_balance = v_new_balance WHERE id = p_user_id;
    INSERT INTO coins_ledger (user_id, delta, balance_after, tx_type, reference_id, description)
    VALUES (p_user_id, p_delta, v_new_balance, p_tx_type, p_ref_id, p_desc);
    RETURN v_new_balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION check_and_unlock_match()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.user1_answer IS NOT NULL AND NEW.user2_answer IS NOT NULL AND OLD.status = 'pending_answers' THEN
        NEW.status := 'unlocked';
        PERFORM append_coin_transaction(NEW.user1_id, 100, 'match_reward'::coin_tx_type_enum, NEW.id, 'Weekly Classmate Icebreaker Unlocked');
        PERFORM append_coin_transaction(NEW.user2_id, 100, 'match_reward'::coin_tx_type_enum, NEW.id, 'Weekly Classmate Icebreaker Unlocked');
        INSERT INTO direct_messages (sender_id, recipient_id, match_id, content, is_system_message)
        VALUES (NEW.user1_id, NEW.user2_id, NEW.id, '🎉 Answers unlocked! Start chatting below.', TRUE);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_and_unlock_match ON classmate_matches;
CREATE TRIGGER trg_check_and_unlock_match
BEFORE UPDATE OF user1_answer, user2_answer ON classmate_matches
FOR EACH ROW
EXECUTE FUNCTION check_and_unlock_match();

CREATE TABLE IF NOT EXISTS badges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    badge_type badge_type_enum NOT NULL,
    is_pinned BOOLEAN DEFAULT FALSE,
    awarded_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_user_badge UNIQUE (user_id, badge_type)
);

CREATE TABLE IF NOT EXISTS game_stake_escrow (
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
-- 8. CAMPUS TRUST CREDIT LINES (Phase 6)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS credit_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    type VARCHAR(20) NOT NULL CHECK (type IN ('drawdown', 'repayment', 'limit_adjustment', 'emergency_grant')),
    purpose VARCHAR(120) NOT NULL,
    status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'defaulted')),
    due_date TIMESTAMPTZ,
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION draw_credit_line(
    p_user_id UUID,
    p_amount NUMERIC,
    p_purpose VARCHAR(120),
    p_due_days INT DEFAULT 14
)
RETURNS JSONB AS $$
DECLARE
    v_profile RECORD;
    v_new_used NUMERIC;
    v_tx_id UUID;
BEGIN
    SELECT * INTO v_profile FROM profiles WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'message', 'Student profile not found.'); END IF;
    IF NOT v_profile.is_verified THEN RETURN jsonb_build_object('success', false, 'message', 'Verification required.'); END IF;
    IF v_profile.credit_status = 'frozen' THEN RETURN jsonb_build_object('success', false, 'message', 'Credit line is frozen.'); END IF;
    IF (v_profile.credit_used + p_amount) > v_profile.credit_limit THEN
        RETURN jsonb_build_object('success', false, 'message', format('Drawdown exceeds available credit limit. Available: 🪙%s', (v_profile.credit_limit - v_profile.credit_used)));
    END IF;

    v_new_used := v_profile.credit_used + p_amount;
    UPDATE profiles SET credit_used = v_new_used, credit_status = 'drawdown_active' WHERE id = p_user_id;
    INSERT INTO credit_transactions (user_id, amount, type, purpose, status, due_date)
    VALUES (p_user_id, p_amount, 'drawdown', p_purpose, 'completed', NOW() + (p_due_days || ' days')::INTERVAL)
    RETURNING id INTO v_tx_id;

    RETURN jsonb_build_object('success', true, 'transaction_id', v_tx_id, 'amount', p_amount, 'credit_available', (v_profile.credit_limit - v_new_used), 'message', format('Successfully drawn 🪙%s for %s.', p_amount, p_purpose));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION repay_credit_line(p_user_id UUID, p_amount NUMERIC)
RETURNS JSONB AS $$
DECLARE
    v_profile RECORD;
    v_new_used NUMERIC;
    v_repay_amount NUMERIC;
    v_new_status VARCHAR(20);
BEGIN
    SELECT * INTO v_profile FROM profiles WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'message', 'Profile not found.'); END IF;
    IF v_profile.credit_used <= 0 THEN RETURN jsonb_build_object('success', false, 'message', 'No outstanding credit drawdown to repay.'); END IF;

    v_repay_amount := LEAST(p_amount, v_profile.credit_used);
    v_new_used := v_profile.credit_used - v_repay_amount;
    v_new_status := CASE WHEN v_new_used <= 0 THEN 'good_standing' ELSE 'drawdown_active' END;

    UPDATE profiles SET credit_used = v_new_used, credit_status = v_new_status, reliability_score = LEAST(100.00, reliability_score + 1.50) WHERE id = p_user_id;
    INSERT INTO credit_transactions (user_id, amount, type, purpose, status) VALUES (p_user_id, v_repay_amount, 'repayment', 'Campus Credit Line Repayment', 'completed');
    PERFORM append_coin_transaction(p_user_id, 50, 'streak_bonus'::coin_tx_type_enum, NULL, 'Credit Line on-time repayment bonus');

    RETURN jsonb_build_object('success', true, 'repaid', v_repay_amount, 'remaining_debt', v_new_used, 'message', format('Repayment of 🪙%s confirmed! +1.5%% Reliability and +50 Coins awarded.', v_repay_amount));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION admin_adjust_credit_limit(p_admin_id UUID, p_target_user_id UUID, p_new_limit NUMERIC, p_reason TEXT DEFAULT 'Administrative review')
RETURNS JSONB AS $$
DECLARE
    v_admin_role VARCHAR(20);
BEGIN
    SELECT role INTO v_admin_role FROM profiles WHERE id = p_admin_id;
    IF v_admin_role NOT IN ('admin', 'dept_rep', 'proctor') THEN
        RETURN jsonb_build_object('success', false, 'message', 'Unauthorized: Admin privileges required.');
    END IF;
    UPDATE profiles SET credit_limit = p_new_limit WHERE id = p_target_user_id;
    INSERT INTO credit_transactions (user_id, amount, type, purpose, status, admin_notes)
    VALUES (p_target_user_id, p_new_limit, 'limit_adjustment', 'Admin Limit Adjustment', 'completed', p_reason);
    RETURN jsonb_build_object('success', true, 'new_limit', p_new_limit, 'message', format('Credit limit updated to 🪙%s for student.', p_new_limit));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 9. ROW-LEVEL SECURITY (RLS) POLICIES & PUBLIC VIEWS
-- ==============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vouches ENABLE ROW LEVEL SECURITY;
ALTER TABLE communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE squad_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE classmate_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE bingo_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE bingo_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE coins_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_transactions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION can_view_real_identity(p_target_id UUID, p_viewer_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    IF p_target_id = p_viewer_id THEN RETURN TRUE; END IF;
    IF EXISTS (SELECT 1 FROM profiles WHERE id = p_viewer_id AND role IN ('admin', 'dept_rep', 'proctor')) THEN RETURN TRUE; END IF;
    IF EXISTS (
        SELECT 1 FROM squad_members sm1
        JOIN squad_members sm2 ON sm1.thread_id = sm2.thread_id
        JOIN threads t ON sm1.thread_id = t.id
        WHERE sm1.user_id = p_viewer_id AND sm2.user_id = p_target_id
          AND sm1.status = 'accepted' AND sm2.status = 'accepted'
          AND t.status IN ('squad_full', 'completed')
    ) THEN RETURN TRUE; END IF;
    IF EXISTS (
        SELECT 1 FROM classmate_matches cm
        WHERE ((cm.user1_id = p_viewer_id AND cm.user2_id = p_target_id)
            OR (cm.user2_id = p_viewer_id AND cm.user1_id = p_target_id))
          AND cm.user1_wants_reveal = TRUE AND cm.user2_wants_reveal = TRUE
    ) THEN RETURN TRUE; END IF;
    IF EXISTS (
        SELECT 1 FROM bingo_scans bs
        WHERE (bs.scanner_id = p_viewer_id AND bs.scanned_id = p_target_id)
           OR (bs.scanner_id = p_target_id AND bs.scanned_id = p_viewer_id)
    ) THEN RETURN TRUE; END IF;
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP POLICY IF EXISTS profiles_select_own ON profiles;
CREATE POLICY profiles_select_own ON profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_select_authorized ON profiles;
CREATE POLICY profiles_select_authorized ON profiles FOR SELECT USING (can_view_real_identity(id, auth.uid()));

DROP POLICY IF EXISTS profiles_insert_own ON profiles;
CREATE POLICY profiles_insert_own ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profiles_update_own ON profiles;
CREATE POLICY profiles_update_own ON profiles FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS communities_read_all ON communities;
CREATE POLICY communities_read_all ON communities FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS threads_read_public ON threads;
CREATE POLICY threads_read_public ON threads FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS threads_insert_verified ON threads;
CREATE POLICY threads_insert_verified ON threads FOR INSERT WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS threads_update_owner ON threads;
CREATE POLICY threads_update_owner ON threads FOR UPDATE USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS squad_members_read ON squad_members;
CREATE POLICY squad_members_read ON squad_members FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS squad_members_apply ON squad_members;
CREATE POLICY squad_members_apply ON squad_members FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS classmate_matches_rw ON classmate_matches;
CREATE POLICY classmate_matches_rw ON classmate_matches FOR ALL USING (auth.uid() = user1_id OR auth.uid() = user2_id);

DROP POLICY IF EXISTS dm_participants_read ON direct_messages;
CREATE POLICY dm_participants_read ON direct_messages FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

DROP POLICY IF EXISTS dm_participants_send ON direct_messages;
CREATE POLICY dm_participants_send ON direct_messages FOR INSERT WITH CHECK (auth.uid() = sender_id);

DROP POLICY IF EXISTS coins_ledger_own ON coins_ledger;
CREATE POLICY coins_ledger_own ON coins_ledger FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS credit_tx_policy ON credit_transactions;
CREATE POLICY credit_tx_policy ON credit_transactions FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'dept_rep', 'proctor'))
    OR user_id = auth.uid()
);

DROP POLICY IF EXISTS vouches_rw ON vouches;
CREATE POLICY vouches_rw ON vouches FOR ALL USING (auth.uid() = voucher_id OR auth.uid() = vouchee_id);

DROP POLICY IF EXISTS bingo_cards_rw ON bingo_cards;
CREATE POLICY bingo_cards_rw ON bingo_cards FOR ALL USING (auth.uid() = user_id);

DROP POLICY IF EXISTS bingo_scans_rw ON bingo_scans;
CREATE POLICY bingo_scans_rw ON bingo_scans FOR ALL USING (auth.uid() = scanner_id OR auth.uid() = scanned_id);

DROP POLICY IF EXISTS badges_read ON badges;
CREATE POLICY badges_read ON badges FOR SELECT USING (TRUE);

ALTER TABLE game_stake_escrow ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS escrow_read ON game_stake_escrow;
CREATE POLICY escrow_read ON game_stake_escrow FOR SELECT USING (TRUE);

-- Grant schema, table, sequence, and function privileges (RLS still strictly controls row access)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

