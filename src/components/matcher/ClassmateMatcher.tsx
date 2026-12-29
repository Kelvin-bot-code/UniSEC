import React, { useState } from 'react';
import { 
  Sparkles, 
  Lock, 
  Unlock, 
  Send, 
  UserCheck, 
  FlipHorizontal,
  FileText,
  Radio,
  ShieldCheck
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';

export const ClassmateMatcher: React.FC = () => {
  const { 
    currentUser, 
    isAuthenticated,
    allUsers,
    activeMatch, 
    matchMessages,
    submitIcebreakerAnswer, 
    proposeClassmateNameReveal,
    sendDirectMessage,
    requestCohortMatch
  } = useUni();

  const [inputAnswer, setInputAnswer] = useState('');
  const [chatMessage, setChatMessage] = useState('');
  const [isPairing, setIsPairing] = useState(false);
  const [pairNotice, setPairNotice] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  if (!isAuthenticated) {
    return (
      <div className="p-10 text-center specular-card rounded-2xl max-w-lg mx-auto mt-6 space-y-3">
        <ShieldCheck className="w-10 h-10 text-black mx-auto" />
        <h2 className="font-display font-black text-3xl text-black uppercase">Sign In to Join Weekly Classmate Match</h2>
        <p className="text-xs text-slate-700 font-semibold leading-relaxed font-mono-code">
          Verify your Saveetha ID card or Register Number to get paired with a classmate from your department and section.
        </p>
      </div>
    );
  }

  if (!activeMatch) {
    const handlePairNow = async () => {
      sounds.playClick();
      setIsPairing(true);
      setPairNotice(null);
      const res = await requestCohortMatch();
      setIsPairing(false);
      setPairNotice({
        type: res.success ? 'success' : 'info',
        text: res.message,
      });
    };

    return (
      <div className="p-8 sm:p-10 text-center specular-card rounded-2xl max-w-lg mx-auto mt-6 space-y-4">
        <div className="w-14 h-14 rounded-full bg-[#ffd400] border-2 border-black flex items-center justify-center mx-auto text-black">
          <Radio className="w-7 h-7 animate-pulse" />
        </div>
        <span className="inline-block text-[10px] font-mono-code font-black uppercase tracking-widest text-black bg-[#9eff00] px-2.5 py-1 rounded-full border-2 border-black">
          Cohort Radar Active
        </span>
        <h2 className="font-display font-black text-3xl text-black uppercase">Next Match Queued</h2>
        <p className="text-xs text-slate-700 font-semibold leading-relaxed font-mono-code">
          You are queued in <span className="text-black font-black bg-[#f4f4f0] px-1.5 rounded border border-black">{currentUser.dept} &apos;{String(currentUser.batch_year).slice(-2)} Sec {currentUser.section}</span>. Pair up with a classmate to start chatting.
        </p>

        {pairNotice && (
          <div className={`p-2.5 rounded-xl text-xs font-mono-code font-bold border-2 border-black ${
            pairNotice.type === 'success' ? 'bg-[#dcfce7] text-black' : 'bg-[#e0f2fe] text-black'
          }`}>
            {pairNotice.text}
          </div>
        )}

        <button
          onClick={handlePairNow}
          disabled={isPairing}
          className="unisec-neo-window-btn"
        >
          <Sparkles className="w-4 h-4" />
          <span>{isPairing ? 'Scanning Verified Cohort Pool...' : 'Pair With Verified Classmate Now'}</span>
        </button>
      </div>
    );
  }

  const isUser1 = currentUser.id === activeMatch.user1_id;
  const peerId = isUser1 ? activeMatch.user2_id : activeMatch.user1_id;
  const peerUser = allUsers.find(u => u.id === peerId);

  const peerAlias = peerUser?.alias || activeMatch.matched_alias || 'classmate';
  const myAnswer = activeMatch.user_answer || '';
  const peerAnswer = activeMatch.peer_answer || '';
  const isUnlocked = activeMatch.is_unlocked || Boolean(myAnswer.trim() && peerAnswer.trim());
  const isMutuallyRevealed = activeMatch.is_mutually_revealed;
  const peerRevealedLegalName = peerUser?.legal_name || activeMatch.revealed_legal_name || 'Verified Classmate';
  const peerRevealedRegNo = peerUser?.reg_no || activeMatch.revealed_reg_no || 'Verified SEC Reg No';

  const handleAnswerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputAnswer.trim()) return;
    sounds.playChime();
    submitIcebreakerAnswer(inputAnswer);
    setInputAnswer('');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;
    sounds.playClick();
    sendDirectMessage(chatMessage);
    setChatMessage('');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="specular-card rounded-2xl p-5 sm:p-6 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 radar-pip relative" />
            <span className="text-xs font-mono-code font-black text-black uppercase tracking-wider bg-[#9eff00] border border-black px-2 py-0.5 rounded">
              Automated Classmate Match Active
            </span>
          </div>
          <span className="text-[11px] text-slate-700 font-mono-code font-bold">Week of {activeMatch.week_date}</span>
        </div>

        <h1 className="font-display font-black text-4xl sm:text-5xl text-black uppercase mt-2 tracking-wide">
          Breaking &ldquo;Same Class, Never Spoke&rdquo;
        </h1>
        <p className="text-xs sm:text-[13px] text-slate-700 font-semibold mt-1 leading-relaxed">
          You are paired with a classmate in <span className="text-black font-black">{currentUser.dept} &apos;{String(currentUser.batch_year).slice(-2)} Sec {currentUser.section}</span>.
        </p>

        {/* Dynamic You vs Peer Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs bg-[#f4f4f0] border-2 border-black p-3 rounded-xl font-mono-code">
          <div className="flex items-center gap-2 font-black text-black">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6366f1] border border-black" />
            <span>You: @{currentUser.alias}</span>
          </div>
          <span className="text-slate-600 font-black">MATCHED</span>
          <div className="flex items-center gap-2 font-black text-black">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff66a3] border border-black" />
            <span>Peer: @{peerAlias}</span>
          </div>
          <span className="text-[10px] text-black font-black bg-[#ffd400] border border-black px-2 py-0.5 rounded-full">
            +100 🪙 on unlock
          </span>
        </div>
      </div>

      {/* Prompt Card */}
      <div className="relative specular-card rounded-2xl p-5 sm:p-6 overflow-hidden">
        <div className="flex items-center justify-between mb-3 border-b-2 border-black/15 pb-2 text-xs font-mono-code">
          <div className="flex items-center gap-2 text-black font-black">
            <FileText className="w-4 h-4 text-black" />
            <span>DAILY PROMPT</span>
          </div>
          <div className="text-[11px]">
            {isUnlocked ? (
              <span className="text-emerald-800 font-black flex items-center gap-1">
                <Unlock className="w-3.5 h-3.5" /> Both Answered (+100 🪙)
              </span>
            ) : (
              <span className="text-slate-700 font-bold flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" /> Locked until both reply
              </span>
            )}
          </div>
        </div>

        <div className="p-4 bg-[#ffd400] border-2 border-black rounded-xl font-anime font-black text-base sm:text-lg text-black text-center">
          &ldquo;{activeMatch.icebreaker_prompt}&rdquo;
        </div>

        {/* Double-Blind Answer Cards */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#f4f4f0] border-2 border-black flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono-code font-black text-black mb-1 flex items-center justify-between">
                <span>YOUR SUBMISSION</span>
                <span className="text-[10px] text-indigo-800 font-black">@{currentUser.alias}</span>
              </div>
              {myAnswer ? (
                <div className="mt-2 space-y-2">
                  <p className="text-xs sm:text-[13px] text-black leading-relaxed italic font-mono-code bg-white p-3 rounded-lg border-2 border-black">
                    &ldquo;{myAnswer}&rdquo;
                  </p>
                  <div className="text-[10px] text-emerald-800 font-mono-code font-black flex items-center gap-1">
                    Submitted
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAnswerSubmit} className="mt-2 space-y-2">
                  <textarea
                    rows={3}
                    placeholder="Type your honest or funny answer..."
                    value={inputAnswer}
                    onChange={(e) => setInputAnswer(e.target.value)}
                    className="w-full bg-white border-2 border-black rounded-lg p-2.5 text-xs text-black placeholder-slate-500 focus:outline-none font-mono-code resize-none"
                    required
                  />
                  <button
                    type="submit"
                    className="w-full py-2 bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] font-anime font-black text-xs text-black rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> Lock In Answer
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#f4f4f0] border-2 border-black relative overflow-hidden flex flex-col justify-between min-h-[140px]">
            <div>
              <div className="text-xs font-mono-code font-black text-black mb-1 flex items-center justify-between">
                <span>CLASSMATE SUBMISSION</span>
                <span className="text-[10px] text-[#db2777] font-black">@{peerAlias}</span>
              </div>

              {isUnlocked && peerAnswer ? (
                <div className="mt-2 space-y-2">
                  <p className="text-xs sm:text-[13px] text-black leading-relaxed italic font-mono-code bg-white p-3 rounded-lg border-2 border-black">
                    &ldquo;{peerAnswer}&rdquo;
                  </p>
                  <div className="text-[10px] text-emerald-800 font-mono-code font-black flex items-center gap-1">
                    Unlocked &amp; Verified
                  </div>
                </div>
              ) : (
                <div className="mt-4 text-center text-xs text-slate-700 font-mono-code font-bold">
                  {peerAnswer ? 'Classmate has answered — submit yours to reveal.' : 'Waiting for classmate to answer...'}
                </div>
              )}
            </div>

            {!isUnlocked && (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
                <Lock className="w-5 h-5 text-black mb-1" />
                <div className="text-xs font-anime font-black text-black">Answer Encrypted</div>
                <p className="text-[10px] text-slate-700 font-bold mt-0.5 font-mono-code">
                  Unlocks automatically when both classmates submit.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Double Opt-In Mutual Name Reveal Box */}
      {isUnlocked && (
        <div className={`p-5 rounded-2xl specular-card transition-all ${
          isMutuallyRevealed ? 'bg-[#dcfce7]' : ''
        }`}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FlipHorizontal className="w-4 h-4 text-black" />
                <span className="font-anime font-black text-base text-black">Mutual Identity Card Flip</span>
                {isMutuallyRevealed && (
                  <span className="text-[10px] bg-[#9eff00] text-black font-mono-code font-black px-2 py-0.5 rounded-full border border-black">
                    REVEALED
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-700 font-semibold mt-1 leading-relaxed">
                Both students must consent. Real names and Register Numbers unlock only after mutual opt-in.
              </p>
            </div>

            {!isMutuallyRevealed && (
              <button
                onClick={() => {
                  sounds.playCardFlip();
                  proposeClassmateNameReveal();
                }}
                disabled={activeMatch.user_wants_reveal}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#ff66a3] hover:bg-[#ffd400] disabled:opacity-50 border-2 border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                {activeMatch.user_wants_reveal ? 'Waiting for Peer...' : 'Propose Name Reveal (+50 🪙)'}
              </button>
            )}
          </div>

          {isMutuallyRevealed && (
            <div className="mt-4 pt-3 border-t-2 border-black/15 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-in">
              <div className="p-3.5 bg-white border-2 border-black rounded-xl">
                <div className="text-[10px] font-mono-code text-slate-600 font-bold">YOUR VERIFIED IDENTITY</div>
                <div className="font-anime font-black text-black text-base mt-0.5">{currentUser.legal_name}</div>
                <div className="text-xs font-mono-code text-emerald-800 font-black">{currentUser.reg_no}</div>
              </div>

              <div className="p-3.5 bg-white border-2 border-black rounded-xl">
                <div className="text-[10px] font-mono-code text-slate-600 font-bold">CLASSMATE VERIFIED IDENTITY</div>
                <div className="font-anime font-black text-black text-base mt-0.5">{peerRevealedLegalName}</div>
                <div className="text-xs font-mono-code text-emerald-800 font-black">{peerRevealedRegNo}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1-on-1 Direct Message Box */}
      {isUnlocked && (
        <div className="specular-card rounded-2xl p-5 space-y-4">
          <div className="text-xs font-mono-code font-black text-black flex items-center justify-between">
            <span>Direct Chat: @{peerAlias}</span>
            <span className="text-[10px] text-slate-700">Private Channel</span>
          </div>

          <div className="p-3 bg-[#f4f4f0] border-2 border-black rounded-xl space-y-2.5 min-h-[120px] max-h-60 overflow-y-auto">
            {matchMessages.length === 0 ? (
              <div className="text-center text-xs text-slate-600 py-8 font-mono-code font-bold">Say hello to break the ice!</div>
            ) : (
              matchMessages.map(msg => {
                const isOwn = msg.sender_id === currentUser.id || msg.sender_alias === currentUser.alias;
                if (msg.is_system) {
                  return (
                    <div key={msg.id} className="p-2 bg-[#ffd400] border-2 border-black rounded-lg text-center text-xs text-black font-mono-code font-bold">
                      {msg.content}
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                    <div className="text-[10px] text-slate-700 font-mono-code font-bold mb-0.5 px-1">@{msg.sender_alias}</div>
                    <div className={`p-2.5 rounded-xl text-xs sm:text-[13px] max-w-[80%] leading-relaxed border-2 border-black font-semibold ${
                      isOwn ? 'bg-[#9eff00] text-black rounded-tr-none' : 'bg-white text-black rounded-tl-none'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              placeholder={`Message @${peerAlias}...`}
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              className="flex-1 bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
            />
            <button 
              type="submit"
              className="px-4 py-2 bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-black rounded-xl text-xs font-black transition-all flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
