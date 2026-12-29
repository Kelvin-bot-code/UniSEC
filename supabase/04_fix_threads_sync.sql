-- ==============================================================================
-- UniSEC Migration 04: Ensure Threads Table Syncs Cleanly Across All Users
-- Run once in Supabase SQL Editor (~15 lines)
-- ==============================================================================

-- Ensure deadline accepts text labels like 'In 3 days' or dates
ALTER TABLE threads ALTER COLUMN deadline TYPE TEXT USING COALESCE(deadline::TEXT, 'In 3 days');
ALTER TABLE threads ALTER COLUMN deadline SET DEFAULT 'In 3 days';

-- Ensure denormalized creator display columns exist
ALTER TABLE threads ADD COLUMN IF NOT EXISTS creator_alias VARCHAR(40);
ALTER TABLE threads ADD COLUMN IF NOT EXISTS creator_cohort VARCHAR(40);
ALTER TABLE threads ADD COLUMN IF NOT EXISTS creator_reliability NUMERIC(5,2) DEFAULT 98.00;

-- Ensure public read & authenticated insert policies + Realtime are active
DROP POLICY IF EXISTS threads_read_public ON threads;
CREATE POLICY threads_read_public ON threads FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS threads_insert_verified ON threads;
CREATE POLICY threads_insert_verified ON threads FOR INSERT WITH CHECK (auth.uid() = creator_id);

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE threads; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
