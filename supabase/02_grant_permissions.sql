-- ==============================================================================
-- UniSEC Quick Permission Fix (Run once in Supabase SQL Editor)
-- Fixes "401 / 42501 permission denied for table ..." on newly created tables.
-- RLS policies remain strictly active to protect private legal_name & reg_no!
-- ==============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

-- Also ensure missing RLS policies on secondary tables exist
ALTER TABLE game_stake_escrow ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vouches_rw ON vouches;
CREATE POLICY vouches_rw ON vouches FOR ALL USING (auth.uid() = voucher_id OR auth.uid() = vouchee_id);

DROP POLICY IF EXISTS bingo_cards_rw ON bingo_cards;
CREATE POLICY bingo_cards_rw ON bingo_cards FOR ALL USING (auth.uid() = user_id);

DROP POLICY IF EXISTS bingo_scans_rw ON bingo_scans;
CREATE POLICY bingo_scans_rw ON bingo_scans FOR ALL USING (auth.uid() = scanner_id OR auth.uid() = scanned_id);

DROP POLICY IF EXISTS badges_read ON badges;
CREATE POLICY badges_read ON badges FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS escrow_read ON game_stake_escrow;
CREATE POLICY escrow_read ON game_stake_escrow FOR SELECT USING (TRUE);
