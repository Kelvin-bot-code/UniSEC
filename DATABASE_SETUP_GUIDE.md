# UniSEC — $0 Architecture Database & Backend Guide

This guide details how to deploy and connect the **UniSEC Walled-Garden Campus Platform** to a free-tier PostgreSQL database (**Supabase** or **Neon**) on a **$0 infrastructure budget**, maintaining strict **dual-layer privacy**, **Reg-No parsing**, and **contextual name reveals**.

---

## 1. Zero-Cost Infrastructure Overview

| Layer | Service / Provider | Free Tier Allocation | Cost |
| :--- | :--- | :--- | :--- |
| **Frontend Static Hosting** | **Cloudflare Pages** | Unlimited bandwidth & requests, free custom SSL | **$0 / mo** |
| **Relational Database & Auth** | **Supabase** (or Neon) | 500 MB PostgreSQL storage, 50,000 monthly active users | **$0 / mo** |
| **Realtime DM & Squad Sockets** | **Supabase Realtime** | 200 concurrent WebSockets, 2M messages/month | **$0 / mo** |
| **2.5D Anime Hangout 3D P2P** | **Trystero / Google STUN** | `stun:stun.l.google.com:19302` (Zero host server load) | **$0 / mo** |
| **Scheduled Matcher Cron** | **Supabase Edge Functions / pg_cron** | Automated weekly classmate icebreaker pairing | **$0 / mo** |

---

## 2. Step 1: Create Your Free Supabase Project

1. Go to [supabase.com](https://supabase.com) and click **Start your project** (Free plan).
2. Choose a project name (e.g. `unisec-campus-enclave`).
3. Set a strong Database Password.
4. Select the region closest to your campus (e.g. **South Asia - Mumbai** or **Singapore**).
5. Click **Create new project** and wait ~60 seconds for PostgreSQL provisioning.

---

## 3. Step 2: Apply the Foundation Schema

1. Open your Supabase Dashboard and click on the **SQL Editor** tab (left sidebar).
2. Click **New Query**.
3. Open the file:
   [`supabase/migrations/20261123000000_unisec_foundation.sql`](file:///c:/Users/kallw/OneDrive/Desktop/UniSEC/supabase/migrations/20261123000000_unisec_foundation.sql)
4. Copy its entire contents, paste it into the Supabase SQL Editor, and click **RUN**.
5. This creates:
   - `profiles` with regex triggers (`parse_and_lock_reg_no`) that automatically lock Cohort, Dept, and Section directly from university register numbers.
   - `vouches` table with trigger `process_peer_vouch` enforcing the "Chain of Trust".
   - `communities`, `threads`, `squad_members` with auto-slot counting and lock-in triggers.
   - `classmate_matches` for breaking "Same Class, Never Spoke".
   - `coins_ledger` with atomic stored procedure `append_coin_transaction()`.
   - Row-Level Security (RLS) policies concealing real names and register numbers until squad lock or mutual reveal.

---

## 4. Step 3: Populate Sample Seed Data

1. In the Supabase SQL Editor, open a new query tab.
2. Open the file:
   [`supabase/seed.sql`](file:///c:/Users/kallw/OneDrive/Desktop/UniSEC/supabase/seed.sql)
3. Copy its entire contents, paste it into the SQL Editor, and click **RUN**.
4. This instantly populates:
   - 4 verified student personas across CSE, ECE, and AI&DS.
   - 5 mindset hubs (Hackathons, Side Projects, Tech/AI, Study Sprints, Rides).
   - Sample active threads and squad applicants.
   - Active classmate icebreaker match and coin ledger history.

---

## 5. Step 4: Link Frontend to Supabase

### Option A: Direct Web UI (Zero Rebuilds)
1. Open the UniSEC app in your browser (`http://localhost:3000`).
2. In the top navbar, tap the **`$0 STACK DB`** badge.
3. In the modal that opens, paste your **Project URL** and **Anon Public Key** (from Supabase *Project Settings → API*).
4. Tap **Apply Credentials**. The app saves them locally and connects immediately!

### Option B: Local `.env.local` File
1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Set your environment variables:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI...
   ```
3. Restart Vite (`npm run dev`). The navbar badge will illuminate **`🟢 DB: SUPABASE`**!

---

## 6. Step 5: Weekly Automated Classmate Matcher (Free Cron)

To automatically match silent classmates every Monday at 9:00 AM without paying for background workers:

1. In Supabase Dashboard, go to **Database → Extensions** and toggle on **`pg_cron`**.
2. Run this SQL in the SQL Editor:

```sql
SELECT cron.schedule(
    'weekly-classmate-matcher',
    '0 9 * * 1', -- Every Monday at 9:00 AM
    $$
    -- Match verified students in the same Dept, Batch Year, and Section with no prior DM history
    INSERT INTO classmate_matches (user1_id, user2_id, dept, batch_year, section, icebreaker_prompt)
    SELECT 
        p1.id, 
        p2.id, 
        p1.dept, 
        p1.batch_year, 
        p1.section,
        'Worst lab record submission moment or go-to canteen order?'
    FROM profiles p1
    CROSS JOIN LATERAL (
        SELECT p2.id 
        FROM profiles p2
        WHERE p2.dept = p1.dept 
          AND p2.batch_year = p1.batch_year 
          AND p2.section = p1.section
          AND p2.id != p1.id
          AND p2.is_verified = TRUE
          AND NOT EXISTS (
              SELECT 1 FROM direct_messages dm
              WHERE (dm.sender_id = p1.id AND dm.match_id IN (SELECT id FROM classmate_matches WHERE user1_id = p2.id OR user2_id = p2.id))
          )
        LIMIT 1
    ) p2
    WHERE p1.is_verified = TRUE
    ON CONFLICT DO NOTHING;
    $$
);
```

---

## 7. Dual-Layer Privacy Verification

| State | Who can see Alias (`@pixel_drifter`) | Who can see Real Name (`Pooja Sundaram`) & Reg No |
| :--- | :--- | :--- |
| **Browsing Communities / Threads** | Everyone in university enclave | Strictly concealed |
| **Squad Application** | Thread creator and applicants | Strictly concealed |
| **Squad Locked by Creator** | Squad teammates | **Revealed exclusively to locked teammates** |
| **Classmate Match (Icebreaker)** | Matched classmate | Concealed until **both tap "Propose Name Reveal"** |
| **Campus Bingo QR Scan** | Scanner & Scanned student | **Revealed simultaneously** as Campus Friends |
