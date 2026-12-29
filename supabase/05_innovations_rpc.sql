-- ==============================================================================
-- UniSEC Migration 05: Post-Connection Arena, Bounties, Matcher & Credit RPCs
-- Paste & Run ONCE in Supabase SQL Editor (~7 KB)
-- ==============================================================================

-- 1. ALGORITHMIC COHORT MATCHMAKER RPC
-- Pairs the requesting verified student with another real registered classmate.
-- Prioritizes same dept + batch_year, falls back to cross-department builder match.
CREATE OR REPLACE FUNCTION request_cohort_match(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_me RECORD;
    v_peer RECORD;
    v_week_date DATE := DATE_TRUNC('week', NOW())::DATE;
    v_existing_id UUID;
    v_match_id UUID;
    v_prompts TEXT[] := ARRAY[
        'Worst lab record submission moment or go-to canteen order?',
        'If you could automate one annoying Saveetha college rule, what would it be?',
        'What are you actually trying to build or learn before graduation?',
        'Library 4th floor quiet sprint or Hostel 2 AM debugging — which side are you on?',
        'Pitch a 24-hour hackathon project you wish existed on campus right now.'
    ];
    v_chosen_prompt TEXT;
BEGIN
    SELECT * INTO v_me FROM profiles WHERE id = p_user_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Sign in with a verified profile first.');
    END IF;

    SELECT id INTO v_existing_id
    FROM classmate_matches
    WHERE week_date = v_week_date
      AND (user1_id = p_user_id OR user2_id = p_user_id)
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
        RETURN jsonb_build_object('success', true, 'match_id', v_existing_id, 'message', 'Active weekly match loaded!');
    END IF;

    SELECT p.* INTO v_peer
    FROM profiles p
    WHERE p.id <> p_user_id
      AND NOT EXISTS (
          SELECT 1 FROM classmate_matches cm
          WHERE cm.week_date = v_week_date
            AND ((cm.user1_id = p_user_id AND cm.user2_id = p.id) OR (cm.user2_id = p_user_id AND cm.user1_id = p.id))
      )
    ORDER BY
      (CASE WHEN p.dept = v_me.dept AND p.batch_year = v_me.batch_year THEN 0
            WHEN p.dept = v_me.dept THEN 1
            ELSE 2 END),
      p.reliability_score DESC,
      RANDOM()
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'No other registered Saveetha peers in the pool yet. Share UniSEC with a classmate so you can pair!');
    END IF;

    v_chosen_prompt := v_prompts[1 + FLOOR(RANDOM() * ARRAY_LENGTH(v_prompts, 1))::INT];

    INSERT INTO classmate_matches (
        user1_id, user2_id, dept, batch_year, section, week_date, icebreaker_prompt, status
    ) VALUES (
        p_user_id, v_peer.id, v_me.dept, v_me.batch_year, v_me.section, v_week_date, v_chosen_prompt, 'pending_answers'
    )
    RETURNING id INTO v_match_id;

    INSERT INTO direct_messages (sender_id, recipient_id, match_id, sender_alias, content, is_system_message)
    VALUES (
        p_user_id, v_peer.id, v_match_id, 'UniSEC Matchmaker',
        format('Cohort Match Created (%s ''%s). Answer the 60-second prompt to unlock direct chat!', v_peer.dept, SUBSTRING(v_peer.batch_year::TEXT FROM 3 FOR 2)),
        TRUE
    );

    RETURN jsonb_build_object(
        'success', true,
        'match_id', v_match_id,
        'peer_alias', v_peer.alias,
        'message', format('Paired with @%s (%s ''%s)! Answer the icebreaker to unlock.', v_peer.alias, v_peer.dept, SUBSTRING(v_peer.batch_year::TEXT FROM 3 FOR 2))
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. DYNAMIC MERIT CREDIT TIER EVALUATOR RPC
-- Recalculates Trust Score (0..1000) from real DB activity & upgrades student credit_limit.
CREATE OR REPLACE FUNCTION recalculate_merit_credit_tier(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_p RECORD;
    v_squad_count INT;
    v_bingo_count INT;
    v_shipped_count INT := 0;
    v_score INT;
    v_new_limit NUMERIC;
BEGIN
    SELECT * INTO v_p FROM profiles WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Profile not found.');
    END IF;

    SELECT COUNT(*) INTO v_squad_count FROM squad_members WHERE user_id = p_user_id AND status = 'accepted';
    SELECT COALESCE(CARDINALITY(completed_cells), 0) INTO v_bingo_count FROM bingo_cards WHERE user_id = p_user_id LIMIT 1;
    IF TO_REGCLASS('public.bounty_submissions') IS NOT NULL THEN
        SELECT COUNT(*) INTO v_shipped_count FROM bounty_submissions WHERE submitter_id = p_user_id;
    END IF;

    v_score :=
        (CASE WHEN v_p.is_verified THEN 250 ELSE 0 END) +
        ROUND((v_p.reliability_score / 100.0) * 350)::INT +
        LEAST(200, v_p.weekly_streak * 40) +
        LEAST(200, (v_p.vouch_tokens_available * 25) + (v_squad_count * 40) + (COALESCE(v_bingo_count, 0) * 15) + (v_shipped_count * 50));

    v_new_limit := CASE
        WHEN v_score >= 850 THEN 5000.00
        WHEN v_score >= 700 THEN 3000.00
        WHEN v_score >= 550 THEN 2000.00
        ELSE 1000.00
    END;

    v_new_limit := GREATEST(v_p.credit_limit, v_new_limit);

    UPDATE profiles SET credit_limit = v_new_limit WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'trust_score', v_score,
        'new_limit', v_new_limit,
        'message', format('Trust Score: %s/1000 — Merit Credit Limit set to %s.', v_score, v_new_limit)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. COMPETITIVE CAMPUS BOUNTIES & POST-CONNECTION SHIPPING ARENA
CREATE TABLE IF NOT EXISTS campus_bounties (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('build_sprint', 'dsa_speedrun', 'hackathon', 'research')),
    description TEXT NOT NULL,
    prize_coins INT NOT NULL DEFAULT 300,
    deadline TEXT NOT NULL,
    min_reliability NUMERIC(5,2) DEFAULT 80.00,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'judging', 'completed')),
    created_by_dept TEXT DEFAULT 'ALL SEC',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bounty_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bounty_id TEXT NOT NULL REFERENCES campus_bounties(id) ON DELETE CASCADE,
    submitter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    submitter_alias TEXT NOT NULL,
    submitter_dept TEXT NOT NULL,
    squad_thread_id UUID REFERENCES threads(id) ON DELETE SET NULL,
    squad_title TEXT,
    project_title TEXT NOT NULL,
    summary TEXT NOT NULL,
    demo_url TEXT NOT NULL,
    votes_count INT NOT NULL DEFAULT 0,
    voter_ids TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (bounty_id, submitter_id)
);

-- Seed 4 Official SEC Competitive Arena Tracks (Challenges only, zero fake users)
INSERT INTO campus_bounties (id, title, category, description, prize_coins, deadline, min_reliability, created_by_dept)
VALUES
  (
    'bounty-smart-campus',
    'Saveetha Smart Campus Utility Sprint',
    'build_sprint',
    'Ship a working tool solving a daily SEC campus problem: bus ETA tracker, canteen queue monitor, lab slot booking, or automated attendance analyzer.',
    400,
    'Sunday 11:59 PM',
    80.00,
    'CSE & IT'
  ),
  (
    'bounty-ai-iot-24h',
    'Cross-Dept AI + IoT Prototype Clash',
    'hackathon',
    'Form a cross-department locked squad (e.g. CSE + ECE / IOT / MECH) and ship a sensor + ML prototype or live web inference demo.',
    600,
    'This Month',
    85.00,
    'CROSS-DEPT'
  ),
  (
    'bounty-dsa-speedrun',
    'Placement DSA & System Design Speedrun',
    'dsa_speedrun',
    'Submit an interactive visualizer, LeetCode 150 pattern tracker, or clean system design walkthrough verified by your study sprint squad.',
    250,
    'Bi-Weekly',
    75.00,
    'ALL SEC'
  ),
  (
    'bounty-ieee-blitz',
    'IEEE / Symposium Research Paper Blitz',
    'research',
    'Co-author an abstract + reproducible code repo with a connected teammate for upcoming Saveetha technical symposiums or conferences.',
    350,
    'End of Month',
    85.00,
    'RESEARCH'
  )
ON CONFLICT (id) DO NOTHING;

-- Enable RLS & Grants for Arena tables
ALTER TABLE campus_bounties ENABLE ROW LEVEL SECURITY;
ALTER TABLE bounty_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Bounties viewable by all" ON campus_bounties;
CREATE POLICY "Bounties viewable by all" ON campus_bounties FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Submissions viewable by all" ON bounty_submissions;
CREATE POLICY "Submissions viewable by all" ON bounty_submissions FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Authenticated students submit entries" ON bounty_submissions;
CREATE POLICY "Authenticated students submit entries" ON bounty_submissions
    FOR INSERT WITH CHECK (auth.uid() = submitter_id);

DROP POLICY IF EXISTS "Submitter can update own entry" ON bounty_submissions;
CREATE POLICY "Submitter can update own entry" ON bounty_submissions
    FOR UPDATE USING (auth.uid() = submitter_id);

GRANT SELECT ON campus_bounties TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON bounty_submissions TO anon, authenticated;

-- Turn on Realtime for live Arena submissions & upvotes
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE bounty_submissions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 4. SUBMIT BOUNTY ENTRY RPC (Awards +50 Coin First-Ship Bonus cleanly)
CREATE OR REPLACE FUNCTION submit_bounty_entry(
    p_user_id UUID,
    p_bounty_id TEXT,
    p_project_title TEXT,
    p_summary TEXT,
    p_demo_url TEXT,
    p_squad_thread_id UUID DEFAULT NULL,
    p_squad_title TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_p RECORD;
    v_existing_id UUID;
    v_sub bounty_submissions%ROWTYPE;
    v_bonus INT := 0;
BEGIN
    SELECT * INTO v_p FROM profiles WHERE id = p_user_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Sign in with a verified student profile first.');
    END IF;

    SELECT id INTO v_existing_id
    FROM bounty_submissions
    WHERE bounty_id = p_bounty_id AND submitter_id = p_user_id;

    INSERT INTO bounty_submissions (
        bounty_id, submitter_id, submitter_alias, submitter_dept, squad_thread_id, squad_title, project_title, summary, demo_url
    ) VALUES (
        p_bounty_id, p_user_id, v_p.alias, v_p.dept, p_squad_thread_id, p_squad_title, TRIM(p_project_title), TRIM(p_summary), TRIM(p_demo_url)
    )
    ON CONFLICT (bounty_id, submitter_id) DO UPDATE SET
        project_title = EXCLUDED.project_title,
        summary = EXCLUDED.summary,
        demo_url = EXCLUDED.demo_url,
        squad_thread_id = COALESCE(EXCLUDED.squad_thread_id, bounty_submissions.squad_thread_id),
        squad_title = COALESCE(EXCLUDED.squad_title, bounty_submissions.squad_title)
    RETURNING * INTO v_sub;

    IF v_existing_id IS NULL THEN
        v_bonus := 50;
        UPDATE profiles SET coin_balance = coin_balance + v_bonus WHERE id = p_user_id;
        INSERT INTO coins_ledger (user_id, delta, balance_after, tx_type, description)
        VALUES (p_user_id, v_bonus, v_p.coin_balance + v_bonus, 'squad_complete', format('Shipped Arena project: %s', TRIM(p_project_title)));
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'submission', to_jsonb(v_sub),
        'bonus_coins', v_bonus,
        'message', CASE WHEN v_bonus > 0 THEN 'Project shipped to Campus Arena! +50 🪙 Builder Bonus awarded.' ELSE 'Arena submission updated!' END
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. PEER UPVOTE RPC (Prevents self-votes & duplicates; awards +15 🪙 to builder)
CREATE OR REPLACE FUNCTION upvote_bounty_entry(
    p_user_id UUID,
    p_submission_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_sub RECORD;
    v_creator RECORD;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Sign in with a verified profile to vote.');
    END IF;

    SELECT * INTO v_sub FROM bounty_submissions WHERE id = p_submission_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Submission not found.');
    END IF;

    IF v_sub.submitter_id = p_user_id THEN
        RETURN jsonb_build_object('success', false, 'message', 'Peers must verify & upvote your entry — self-voting is disabled.');
    END IF;

    IF p_user_id::TEXT = ANY(v_sub.voter_ids) THEN
        RETURN jsonb_build_object('success', false, 'message', 'You already endorsed this project.');
    END IF;

    UPDATE bounty_submissions
    SET votes_count = votes_count + 1,
        voter_ids = array_append(voter_ids, p_user_id::TEXT)
    WHERE id = p_submission_id;

    SELECT * INTO v_creator FROM profiles WHERE id = v_sub.submitter_id FOR UPDATE;
    IF FOUND THEN
        UPDATE profiles
        SET coin_balance = coin_balance + 15,
            reliability_score = LEAST(100.00, reliability_score + 0.50)
        WHERE id = v_sub.submitter_id;

        INSERT INTO coins_ledger (user_id, delta, balance_after, tx_type, description)
        VALUES (v_sub.submitter_id, 15, v_creator.coin_balance + 15, 'squad_complete', format('Peer upvote on Arena entry: %s', v_sub.project_title));
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'votes_count', v_sub.votes_count + 1,
        'message', format('Verified peer vote recorded! @%s earned +15 🪙.', v_sub.submitter_alias)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.request_cohort_match(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_merit_credit_tier(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_bounty_entry(UUID, TEXT, TEXT, TEXT, TEXT, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upvote_bounty_entry(UUID, UUID) TO authenticated;
