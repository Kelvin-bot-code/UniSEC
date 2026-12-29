-- ==============================================================================
-- UniSEC Migration: Roles & Campus Credit Line Trust Subsystem (Phase 6)
-- Target Stack: Supabase / Neon (Free Tier PostgreSQL)
-- Features: Student / Admin / Dept-Rep Roles, Campus Credit Line Drawdowns,
--           Repayments, Default Risk Controls, and Sub-Community Moderation.
-- ==============================================================================

-- 1. ADD ROLE & CREDIT COLUMNS TO PROFILES
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'student' CHECK (role IN ('student', 'admin', 'dept_rep', 'proctor')),
ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(10,2) DEFAULT 1000.00 CHECK (credit_limit >= 0),
ADD COLUMN IF NOT EXISTS credit_used NUMERIC(10,2) DEFAULT 0.00 CHECK (credit_used >= 0),
ADD COLUMN IF NOT EXISTS credit_status VARCHAR(20) DEFAULT 'good_standing' CHECK (credit_status IN ('good_standing', 'drawdown_active', 'frozen'));

-- 2. CREATE CREDIT TRANSACTIONS TABLE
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

CREATE INDEX IF NOT EXISTS idx_credit_transactions_user ON credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_type ON credit_transactions(type);

-- 3. STORED PROCEDURE: DRAW CREDIT LINE (Student Initiated)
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

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Student profile not found.');
    END IF;

    IF NOT v_profile.is_verified THEN
        RETURN jsonb_build_object('success', false, 'message', 'Verification required. Have a peer vouch for you before accessing Credit Line.');
    END IF;

    IF v_profile.credit_status = 'frozen' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Credit line is frozen due to previous default or administrative hold.');
    END IF;

    IF (v_profile.credit_used + p_amount) > v_profile.credit_limit THEN
        RETURN jsonb_build_object('success', false, 'message', 
            format('Drawdown exceeds available credit limit. Available: 🪙%s', (v_profile.credit_limit - v_profile.credit_used)));
    END IF;

    v_new_used := v_profile.credit_used + p_amount;

    -- Update user credit state
    UPDATE profiles
    SET credit_used = v_new_used,
        credit_status = 'drawdown_active'
    WHERE id = p_user_id;

    -- Log transaction
    INSERT INTO credit_transactions (user_id, amount, type, purpose, status, due_date)
    VALUES (p_user_id, p_amount, 'drawdown', p_purpose, 'completed', NOW() + (p_due_days || ' days')::INTERVAL)
    RETURNING id INTO v_tx_id;

    RETURN jsonb_build_object(
        'success', true, 
        'transaction_id', v_tx_id,
        'amount', p_amount,
        'credit_available', (v_profile.credit_limit - v_new_used),
        'message', format('Successfully drawn 🪙%s for %s. Repay before %s days.', p_amount, p_purpose, p_due_days)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. STORED PROCEDURE: REPAY CREDIT LINE
CREATE OR REPLACE FUNCTION repay_credit_line(
    p_user_id UUID,
    p_amount NUMERIC
)
RETURNS JSONB AS $$
DECLARE
    v_profile RECORD;
    v_new_used NUMERIC;
    v_repay_amount NUMERIC;
    v_new_status VARCHAR(20);
BEGIN
    SELECT * INTO v_profile FROM profiles WHERE id = p_user_id FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Profile not found.');
    END IF;

    IF v_profile.credit_used <= 0 THEN
        RETURN jsonb_build_object('success', false, 'message', 'No outstanding credit drawdown to repay.');
    END IF;

    v_repay_amount := LEAST(p_amount, v_profile.credit_used);
    v_new_used := v_profile.credit_used - v_repay_amount;
    v_new_status := CASE WHEN v_new_used <= 0 THEN 'good_standing' ELSE 'drawdown_active' END;

    -- Update profile & boost reliability by +1.50% for on-time repayment
    UPDATE profiles
    SET credit_used = v_new_used,
        credit_status = v_new_status,
        reliability_score = LEAST(100.00, reliability_score + 1.50)
    WHERE id = p_user_id;

    -- Log repayment transaction
    INSERT INTO credit_transactions (user_id, amount, type, purpose, status)
    VALUES (p_user_id, v_repay_amount, 'repayment', 'Campus Credit Line Repayment', 'completed');

    -- Award 50 bonus Coins for reliable credit behavior
    PERFORM append_coin_transaction(
        p_user_id, 
        50, 
        'streak_bonus'::coin_tx_type_enum, 
        NULL, 
        'Credit Line on-time repayment bonus'
    );

    RETURN jsonb_build_object(
        'success', true,
        'repaid', v_repay_amount,
        'remaining_debt', v_new_used,
        'message', format('Repayment of 🪙%s confirmed! +1.5%% Reliability and +50 Coins awarded.', v_repay_amount)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. ADMIN STORED PROCEDURE: ADJUST CREDIT LIMIT
CREATE OR REPLACE FUNCTION admin_adjust_credit_limit(
    p_admin_id UUID,
    p_target_user_id UUID,
    p_new_limit NUMERIC,
    p_reason TEXT DEFAULT 'Administrative review'
)
RETURNS JSONB AS $$
DECLARE
    v_admin_role VARCHAR(20);
BEGIN
    SELECT role INTO v_admin_role FROM profiles WHERE id = p_admin_id;

    IF v_admin_role NOT IN ('admin', 'dept_rep', 'proctor') THEN
        RETURN jsonb_build_object('success', false, 'message', 'Unauthorized: Admin privileges required.');
    END IF;

    UPDATE profiles
    SET credit_limit = p_new_limit
    WHERE id = p_target_user_id;

    INSERT INTO credit_transactions (user_id, amount, type, purpose, status, admin_notes)
    VALUES (p_target_user_id, p_new_limit, 'limit_adjustment', 'Admin Limit Adjustment', 'completed', p_reason);

    RETURN jsonb_build_object(
        'success', true,
        'new_limit', p_new_limit,
        'message', format('Credit limit updated to 🪙%s for student.', p_new_limit)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. RLS POLICIES FOR ADMINS
CREATE POLICY "Admins have full view on credit transactions"
ON credit_transactions FOR ALL
USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'dept_rep', 'proctor'))
    OR user_id = auth.uid()
);
