# 🚀 UniSEC — University-Exclusive Intent & Mindset Network

UniSEC is a university-exclusive platform engineered on a strict **$0 infrastructure stack** (Cloudflare Pages + Supabase / Neon free PostgreSQL tier + P2P WebRTC data channels). It solves the silent campus epidemic by dismantling the *"Same Class, Never Spoke"* barrier through intent-driven build squads, double-blind classmate matching, in-person campus bingo, and a 2.5D cel-shaded anime rooftop hangout.

---

## 🏛️ Sequential Six-Phase Architecture

| Phase | Core Objective | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1: Foundation & Identity** | $0 Auth, Reg-No Parser & Alias Identity | Regex pattern validator, auto-cohort locker, peer vouching ("Chain of Trust"), dual-layer profile, QR Passport |
| **Phase 2: MAIN Communities** | Mindset Hubs & Structured Intent Squads | 5 Mindset boards, slot counter (`1/4 Spots Filled`), Squad Lock-in, contextual legal name reveal, anti-ghosting attendance feedback |
| **Phase 3: MAIN Silent Classmates** | Breaking *"Same Class, Never Spoke"* | Weekly cron matcher (same section, zero DM history), 60-second double-blind icebreaker, mutual card-flip name reveal, 3x3 Campus QR Bingo |
| **Phase 4: SUB Gamification** | Economy, Streaks & Department Wars | Atomic `coins_ledger` (PostgreSQL row-locked), earned BadgeCoins trophy case, live CSE vs ECE vs MECH vs AIDS war leaderboard |
| **Phase 5: SUB 2.5D Anime Hangout** | Zero-Server-Cost 3D Rooftop World | Three.js / React Three Fiber cel-shaded scene, 12-player P2P WebRTC (Trystero), 4 game tables (Bluff Bar, Campus UNO, Coup, Dice Duel) with Stakes toggle |
| **Phase 6: SUB Silent Trust & Credit** | Behavioral Trust Engine & Micro-Credit | 4-signal trust score calculation (Tenure, Reliability, Streak, Vouch depth), ₹500–₹5,000 instant credit lines & group squad split pot |

---

## 🔒 Dual-Layer Identity Model

Students interact completely under their alias (e.g. `@neon_spectre`) with a masked cohort badge (`Verified • CSE '28 • Sec A`). Legal names and full Register Numbers remain hidden behind PostgreSQL Row Level Security (RLS) and are revealed **strictly** under three contextual conditions:
1. **Locked Squads:** When a thread creator locks the squad, real names and Reg Nos reveal exclusively to accepted teammates to coordinate in-person.
2. **Double-Opt-In Classmate Match:** When both matched silent classmates click *"Propose Name Reveal"*, both identities unmask simultaneously.
3. **In-Person Campus Bingo:** When two classmates physically scan each other's rotating QR Passport.

---

## 🛠️ Tech Stack & $0 Infrastructure

* **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS (Responsive mobile-first web app)
* **Hosting:** Cloudflare Pages (Free tier: unlimited static bandwidth & requests)
* **Database & Auth:** Supabase / Neon (Free PostgreSQL tier with Row-Level Security)
* **3D Cel-Shaded World:** Three.js + React Three Fiber + Drei (Custom toon materials & billboarded 2.5D tags)
* **Networking:** Trystero / WebRTC DataChannels over Google's free public STUN servers (`stun:stun.l.google.com:19302`)
* **QR Passport & Bingo:** `html5-qrcode` & `qrcode.react` with time-salted client verification

---

## 🚀 Getting Started

### 1. Database Setup (Supabase / Neon)
Run the migration file located at:
```bash
supabase/migrations/20261123000000_unisec_foundation.sql
```
This sets up all tables, triggers, auto-cohort locking functions, atomic coin transaction helpers, and Row-Level Security policies.

### 2. Local Development
```bash
# Install dependencies
npm install

# Start local development server
npm run dev
```

Visit `http://localhost:3000` to interact with all 6 phases:
- Switch between test personas (`neon_spectre`, `pixel_drifter`, `circuit_samurai`, `tensor_witch`)
- Post intent threads, test squad pitches, and trigger contextual name reveals
- Unlock the double-blind classmate icebreaker prompt for 100 Coins
- Scan classmates on the 3x3 Campus Social Bingo grid
- Explore the 2.5D Anime Rooftop Plaza and play at the 4 interactive game tables
