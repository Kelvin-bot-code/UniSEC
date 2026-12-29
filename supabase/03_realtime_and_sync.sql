-- ==============================================================================
-- UniSEC Migration 03: Live Chat, Sub-Communities, Bingo Persistence & Realtime
-- Run this once in Supabase SQL Editor (~4 KB)
-- ==============================================================================

-- 1. Add sender_alias to direct_messages so Realtime payloads render immediately
ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS sender_alias VARCHAR(40);

-- 2. Add grid_state JSONB to bingo_cards for full 3x3 persistence
ALTER TABLE bingo_cards ADD COLUMN IF NOT EXISTS grid_state JSONB;

-- 3. Sub-Community Requests table + Admin community creation
CREATE TABLE IF NOT EXISTS sub_community_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(100) NOT NULL,
    department_or_club VARCHAR(100) NOT NULL,
    reason TEXT NOT NULL,
    requester_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    requester_alias VARCHAR(40) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE sub_community_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sub_comm_req_read ON sub_community_requests;
CREATE POLICY sub_comm_req_read ON sub_community_requests FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS sub_comm_req_insert ON sub_community_requests;
CREATE POLICY sub_comm_req_insert ON sub_community_requests FOR INSERT WITH CHECK (auth.uid() = requester_id);

DROP POLICY IF EXISTS sub_comm_req_update ON sub_community_requests;
CREATE POLICY sub_comm_req_update ON sub_community_requests FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'dept_rep', 'proctor'))
);

DROP POLICY IF EXISTS communities_admin_insert ON communities;
CREATE POLICY communities_admin_insert ON communities FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'dept_rep', 'proctor'))
);

-- 4. Fix squad_members UPDATE policy so thread creators can accept applicants & mark attendance
DROP POLICY IF EXISTS squad_members_creator_update ON squad_members;
CREATE POLICY squad_members_creator_update ON squad_members FOR UPDATE USING (
    EXISTS (SELECT 1 FROM threads t WHERE t.id = squad_members.thread_id AND t.creator_id = auth.uid())
    OR auth.uid() = user_id
);

-- 5. Fix direct_messages SELECT policy to include Squad Chat & Classmate Match participants
DROP POLICY IF EXISTS dm_participants_read ON direct_messages;
CREATE POLICY dm_participants_read ON direct_messages FOR SELECT USING (
    auth.uid() = sender_id
    OR auth.uid() = recipient_id
    OR (
        thread_id IS NOT NULL AND (
            EXISTS (SELECT 1 FROM threads t WHERE t.id = direct_messages.thread_id AND t.creator_id = auth.uid())
            OR EXISTS (
                SELECT 1 FROM squad_members sm
                WHERE sm.thread_id = direct_messages.thread_id
                  AND sm.user_id = auth.uid()
                  AND sm.status = 'accepted'
            )
        )
    )
    OR (
        match_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM classmate_matches cm
            WHERE cm.id = direct_messages.match_id
              AND (cm.user1_id = auth.uid() OR cm.user2_id = auth.uid())
        )
    )
);

-- 6. Grant table permissions for newly added table
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sub_community_requests TO anon, authenticated;

-- 7. Enable Supabase Realtime replication for live multi-device updates
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE threads; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE squad_members; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE direct_messages; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE classmate_matches; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE communities; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE sub_community_requests; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE credit_transactions; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE profiles; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
