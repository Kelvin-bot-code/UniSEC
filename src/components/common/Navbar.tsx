import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Flame, 
  Coins, 
  Ticket, 
  User, 
  QrCode, 
  Wifi, 
  Volume2, 
  VolumeX, 
  Radio, 
  Sparkles,
  AlertOctagon,
  Database,
  CreditCard,
  Search
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';
import { isLiveSupabaseConfigured } from '../../lib/supabase';

interface NavbarProps {
  onOpenAuth: () => void;
  onOpenVouch: () => void;
  onOpenLedger: () => void;
  onOpenQR: () => void;
  onOpenDatabase: () => void;
  onOpenCredit: () => void;
  onOpenAdmin: () => void;
  onOpenCommand: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ 
  onOpenAuth, 
  onOpenVouch, 
  onOpenLedger, 
  onOpenQR,
  onOpenDatabase,
  onOpenCredit,
  onOpenAdmin,
  onOpenCommand
}) => {
  const { currentUser, isAuthenticated } = useUni();
  const [logoClicks, setLogoClicks] = useState(0);
  const [proctorAlert, setProctorAlert] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [campusTime, setCampusTime] = useState('');

  const creditAvailable = Math.max(0, (currentUser.credit_limit ?? 0) - (currentUser.credit_used ?? 0));
  const isAdmin = isAuthenticated && (currentUser.role === 'admin' || currentUser.role === 'dept_rep');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours();
      let period = '7th Hour Lab Sprint • Chai Break Active';
      if (hours >= 0 && hours < 6) period = 'Night Owl Crunch • Library 4th Floor';
      else if (hours >= 6 && hours < 9) period = 'Early Bus Commute • Attendance Rush';
      else if (hours >= 9 && hours < 13) period = 'Theory Lectures • Proxy Running';
      else if (hours >= 13 && hours < 14) period = 'Canteen Lunch Sprint • Samosa War';
      else if (hours >= 17) period = 'Hostel Chill • Hackathon Build Hours';
      
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setCampusTime(`${timeStr} • ${period}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleLogoClick = () => {
    sounds.playClick();
    const newCount = logoClicks + 1;
    setLogoClicks(newCount);
    if (newCount >= 5) {
      sounds.playSquadLock();
      setProctorAlert(true);
      setTimeout(() => {
        setProctorAlert(false);
        setLogoClicks(0);
      }, 5000);
    }
  };

  const toggleSound = () => {
    const muted = sounds.toggleMute();
    setIsMuted(muted);
  };

  return (
    <>
      {/* Easter Egg: Rockstar University Proctor Alert Banner */}
      {proctorAlert && (
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white text-xs font-anime font-black px-4 py-2 flex items-center justify-center gap-2 shadow-lg animate-bounce z-50">
          <AlertOctagon className="w-4 h-4 animate-spin" />
          <span>🚨 PROCTOR PATROL DISPATCH: Mobile squads spotted outside Block 3 Lab! Act like you are studying!</span>
        </div>
      )}

      {/* Campus Atmosphere Sub-Ticker */}
      <div className="bg-[#111726] border-b-2 border-black px-4 py-1 text-[10px] text-slate-200 flex items-center justify-between font-mono-code">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[#4ade80] animate-pulse" />
          <span className="text-white font-bold">{campusTime}</span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-slate-300">
          <span className="flex items-center gap-1">
            <Wifi className="w-3 h-3 text-[#4ade80]" />
            CAMPUS_5G • 74.9% Attendance Buffer Alert
          </span>
          <span>•</span>
          <span className="text-[#ffd400] font-bold">Moodle: Offline</span>
        </div>
      </div>

      {/* Main Neo-Brutalist Sticky Header */}
      <header className="sticky top-0 z-40 bg-white border-b-[3px] border-black px-4 py-2.5 shadow-[0_6px_0_rgba(0,0,0,0.08)] transition-all">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleLogoClick}
              className="relative group w-9 h-9 rounded-xl bg-[#ff66a3] border-2 border-black shadow-[3px_3px_0_#000] flex items-center justify-center font-display font-black text-2xl text-black transition-transform hover:translate-x-[1px] hover:translate-y-[1px]"
              title="Click 5 times for Campus Easter Egg"
            >
              U
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-black text-2xl sm:text-3xl tracking-wider uppercase text-black flex items-center gap-1">
                  UniSEC
                  <span className="text-[10px] text-[#db2777] font-mono-code font-bold tracking-normal">2.5D</span>
                </span>
                
                {/* Interactive DB & Architecture Pill */}
                <button
                  onClick={() => {
                    sounds.playClick();
                    onOpenDatabase();
                  }}
                  className={`text-[9px] font-mono-code font-black px-2 py-0.5 rounded-md border-2 border-black shadow-[2px_2px_0_#000] transition-all flex items-center gap-1 cursor-pointer ${
                    isLiveSupabaseConfigured
                      ? 'bg-[#9eff00] text-black hover:bg-[#4ade80]'
                      : 'bg-[#e0e7ff] text-black hover:bg-[#c7d2fe]'
                  }`}
                  title="Click to view Supabase / PostgreSQL architecture & connection"
                >
                  <Database className="w-2.5 h-2.5 text-black" />
                  <span>{isLiveSupabaseConfigured ? 'DB: SUPABASE' : '$0 STACK DB'}</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-700">
                <span className="font-bold text-black flex items-center gap-1">
                  <span className={`w-2 h-2 rounded-full border border-black ${isAuthenticated ? 'bg-[#4ade80]' : 'bg-[#ffd400]'}`} />
                  {isAuthenticated ? `@${currentUser.alias}` : 'Not Signed In'}
                </span>
                <span className="text-slate-400">•</span>
                <span className={`flex items-center gap-0.5 font-mono-code text-[11px] font-bold ${currentUser.is_verified ? 'text-emerald-700' : 'text-amber-700'}`}>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {isAuthenticated
                    ? (currentUser.is_verified ? `Verified • ${currentUser.dept} '${String(currentUser.batch_year).slice(-2)}` : 'Unverified')
                    : 'Verify Saveetha ID'}
                </span>
              </div>
            </div>
          </div>

          {/* Status Counters & Badges */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Global Command Palette Button */}
            <button
              onClick={() => {
                sounds.playClick();
                onOpenCommand();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f4f4f0] border-2 border-black shadow-[2px_2px_0_#000] text-black hover:bg-[#1ac2ff] transition-all text-xs font-mono-code font-bold cursor-pointer"
              title="Search 5,040 students, squads & commands (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-black" />
              <span className="hidden md:inline text-[11px]">Search</span>
              <kbd className="hidden sm:inline px-1 rounded bg-white border border-black text-[9px] text-black">
                Ctrl K
              </kbd>
            </button>

            {/* Audio Feedback Mute Toggle */}
            <button
              onClick={toggleSound}
              className="p-1.5 rounded-lg bg-[#f4f4f0] border-2 border-black shadow-[2px_2px_0_#000] text-black hover:bg-[#ffd400] transition-all text-xs"
              title={isMuted ? 'Tactile Sounds Muted' : 'Tactile Sounds Active'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-600" /> : <Volume2 className="w-3.5 h-3.5 text-black" />}
            </button>

            {isAuthenticated ? (
              <>
                {/* Vouch Tokens */}
                <button
                  onClick={() => {
                    sounds.playClick();
                    onOpenVouch();
                  }}
                  className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-xs text-black hover:bg-[#1ac2ff] transition-all font-mono-code font-black"
                  title="Peer Vouch Tokens"
                >
                  <Ticket className="w-3.5 h-3.5 text-black" />
                  <span>{currentUser.vouch_tokens_available}</span>
                  <span className="text-[10px] hidden md:inline font-bold">Vouches</span>
                </button>

                {/* Weekly Streak */}
                <div 
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ffedd5] border-2 border-black shadow-[2px_2px_0_#000] text-xs text-black font-mono-code font-black"
                  title="Weekly Activity Streak"
                >
                  <Flame className="w-3.5 h-3.5 text-orange-600 fill-orange-500" />
                  <span>{currentUser.weekly_streak}w</span>
                </div>

                {/* Coins Pill */}
                <button
                  onClick={() => {
                    sounds.playCoin();
                    onOpenLedger();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-black hover:bg-[#9eff00] transition-all cursor-pointer"
                  title="Click to view Coin Ledger"
                >
                  <Coins className="w-4 h-4 text-black" />
                  <span className="font-anime font-black text-sm">{currentUser.coin_balance}</span>
                </button>

                {/* Campus Credit Line Pill */}
                <button
                  onClick={() => {
                    sounds.playClick();
                    onOpenCredit();
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#4ade80] border-2 border-black shadow-[2px_2px_0_#000] text-black hover:bg-[#1ac2ff] transition-all font-mono-code font-black cursor-pointer"
                  title="Campus Trust Credit Line (0% Interest)"
                >
                  <CreditCard className="w-3.5 h-3.5 text-black" />
                  <span>🪙{creditAvailable}</span>
                  <span className="text-[10px] hidden xl:inline font-bold">Credit</span>
                </button>

                {/* Admin Desk Button */}
                {isAdmin && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      onOpenAdmin();
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] text-black hover:bg-rose-400 transition-all font-mono-code font-black cursor-pointer"
                    title="University Enclave Admin Command Center"
                  >
                    <AlertOctagon className="w-3.5 h-3.5 text-black" />
                    <span className="text-[11px]">ADMIN DESK</span>
                  </button>
                )}

                {/* QR Passport Button */}
                <button
                  onClick={() => {
                    sounds.playCardFlip();
                    onOpenQR();
                  }}
                  className="p-1.5 rounded-lg bg-[#e0e7ff] border-2 border-black shadow-[2px_2px_0_#000] text-black hover:bg-[#1ac2ff] transition-all"
                  title="My Physical QR Student Passport"
                >
                  <QrCode className="w-4 h-4 text-black" />
                </button>

                {/* Profile / Sign Out */}
                <button
                  onClick={() => {
                    sounds.playClick();
                    onOpenAuth();
                  }}
                  className="p-1.5 rounded-lg bg-[#f4f4f0] border-2 border-black shadow-[2px_2px_0_#000] text-black hover:bg-[#ff66a3] transition-all"
                  title="Account & Sign Out"
                >
                  <User className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  sounds.playClick();
                  onOpenAuth();
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs transition-all cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span>Sign In / Verify ID</span>
              </button>
            )}
          </div>
        </div>
      </header>
    </>
  );
};
