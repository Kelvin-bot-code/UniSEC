import React, { useState } from 'react';
import { 
  X, 
  Lock, 
  Users, 
  ShieldCheck, 
  Check, 
  Send, 
  Sparkles, 
  UserCheck, 
  MessageSquare, 
  UserX,
  Trophy
} from 'lucide-react';
import { Thread, SquadMember } from '../../types';
import { useUni } from '../../context/UniContext';

interface SquadDrawerProps {
  thread: Thread | null;
  onClose: () => void;
  onShipToArena?: (thread: Thread) => void;
}

export const SquadDrawer: React.FC<SquadDrawerProps> = ({ thread, onClose, onShipToArena }) => {
  const { 
    currentUser, 
    squadMembers, 
    squadMessages,
    applyToSquad, 
    acceptSquadApplicant, 
    lockSquad, 
    submitSquadAttendance,
    sendSquadMessage
  } = useUni();

  const [activeTab, setActiveTab] = useState<'roster' | 'chat'>('roster');
  const [pitch, setPitch] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [applySuccess, setApplySuccess] = useState(false);

  if (!thread) return null;

  const members = squadMembers[thread.id] || [];
  const messages = squadMessages[thread.id] || [];
  const hasCreatorRow = members.some(m => m.user_id === thread.creator_id);
  const creatorFallback: SquadMember = {
    id: `creator-${thread.id}`,
    thread_id: thread.id,
    user_id: thread.creator_id,
    user_alias: thread.creator_alias,
    user_cohort: thread.creator_cohort,
    user_reliability: thread.creator_reliability,
    pitch: 'Squad Creator',
    status: 'accepted',
    showed_up: null,
    created_at: thread.created_at,
  };
  const acceptedMembers = [
    ...(!hasCreatorRow ? [creatorFallback] : []),
    ...members.filter(m => m.status === 'accepted'),
  ];
  const pendingApplicants = members.filter(m => m.status === 'applied');
  const isCreator = thread.creator_id === currentUser.id || thread.creator_alias === currentUser.alias;
  const isLocked = thread.status === 'squad_full' || thread.status === 'completed';
  const isMember = isCreator || members.some(m => (m.user_id === currentUser.id || m.user_alias === currentUser.alias) && m.status === 'accepted');
  const hasApplied = members.some(m => (m.user_id === currentUser.id || m.user_alias === currentUser.alias) && m.status === 'applied');

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pitch.trim()) return;
    const ok = applyToSquad(thread.id, pitch);
    if (ok) {
      setPitch('');
      setApplySuccess(true);
      setTimeout(() => setApplySuccess(false), 3000);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendSquadMessage(thread.id, chatInput);
    setChatInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-l-[3px] border-black w-full max-w-lg h-full flex flex-col shadow-[-10px_0_0_#000] text-black">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#ffd400]">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-black ${
                isLocked 
                  ? 'bg-[#9eff00] text-black' 
                  : 'bg-white text-black'
              }`}>
                {isLocked ? '🔒 Squad Locked & Unmasked' : '⚡ Open Applications'}
              </span>
              <span className="text-xs text-black font-mono-code font-black">
                {thread.filled_slots} / {thread.total_slots} Slots
              </span>
            </div>
            <h2 className="font-display font-black text-2xl text-black uppercase mt-1 line-clamp-1">{thread.title}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher: Roster vs Chat */}
        <div className="grid grid-cols-2 p-1.5 bg-[#f4f4f0] border-b-[3px] border-black text-xs font-mono-code font-black gap-1.5">
          <button
            onClick={() => setActiveTab('roster')}
            className={`py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 border-2 border-black ${
              activeTab === 'roster' ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#9eff00]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Squad Roster ({acceptedMembers.length})
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 border-2 border-black ${
              activeTab === 'chat' ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#1ac2ff]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Private Chat ({messages.length})
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#fcfbf6]">
          {activeTab === 'roster' ? (
            <>
              {/* Contextual Name Reveal Alert Box */}
              {isLocked ? (
                <div className="p-3.5 bg-[#9eff00] border-2 border-black rounded-xl text-xs space-y-1">
                  <div className="font-black text-black flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-black" />
                    Contextual Identity Reveal Active
                  </div>
                  <p className="text-slate-900 font-semibold leading-relaxed">
                    Squad is locked! Real legal names and Register Numbers are revealed <span className="font-black underline">exclusively to teammates</span> below.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 bg-white border-2 border-black rounded-xl text-xs text-slate-800 flex items-center justify-between">
                  <div>
                    <div className="font-black text-black">Alias-Protected Application</div>
                    <div className="mt-0.5 font-semibold">Teammates interact under @alias until creator locks squad.</div>
                  </div>
                  <Lock className="w-4 h-4 text-black" />
                </div>
              )}

              {/* Current Accepted Squad Members */}
              <div>
                <div className="text-xs font-black text-black mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-black" />
                    Accepted Teammates ({acceptedMembers.length} / {thread.total_slots})
                  </span>
                  {isLocked && <span className="text-[11px] bg-[#9eff00] border border-black px-2 rounded font-black text-black">✓ Squad Full</span>}
                </div>

                <div className="space-y-2.5">
                  {acceptedMembers.map(member => (
                    <div key={member.id} className="p-3 bg-white border-2 border-black rounded-xl shadow-[3px_3px_0_#000]">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-anime font-black text-sm text-black">@{member.user_alias}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f4f4f0] border border-black text-black font-bold">
                              {member.user_cohort}
                            </span>
                            <span className="text-[10px] text-emerald-800 font-black flex items-center gap-0.5">
                              <ShieldCheck className="w-3 h-3" />
                              {member.user_reliability}%
                            </span>
                          </div>
                          
                          {/* Contextual Reveal Display */}
                          {isLocked && (
                            <div className="mt-2 text-xs text-black bg-[#dcfce7] border-2 border-black p-2 rounded-lg flex items-center gap-2">
                              <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                              <div>
                                <div>Real Name: <strong className="font-black">{member.revealed_legal_name || 'Verified Classmate'}</strong></div>
                                <div>Reg No: <strong className="font-black font-mono">{member.revealed_reg_no || 'Verified Member'}</strong></div>
                              </div>
                            </div>
                          )}

                          <div className="text-xs text-slate-700 font-semibold mt-1 italic">
                            &ldquo;{member.pitch}&rdquo;
                          </div>
                        </div>
                      </div>

                      {/* Anti-Ghosting Verification Controls */}
                      {isCreator && isLocked && member.user_id !== currentUser.id && (
                        <div className="mt-2.5 pt-2 border-t-2 border-black/15 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-700">Post-Event Attendance:</span>
                          {member.showed_up === null ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => submitSquadAttendance(thread.id, member.id, true)}
                                className="px-2 py-1 bg-[#9eff00] hover:bg-[#4ade80] text-black border border-black rounded text-[11px] font-black transition-all"
                              >
                                ✓ Showed Up (+25🪙)
                              </button>
                              <button
                                onClick={() => submitSquadAttendance(thread.id, member.id, false)}
                                className="px-2 py-1 bg-[#ff66a3] hover:bg-rose-400 text-black border border-black rounded text-[11px] font-black transition-all"
                              >
                                Flag No-Show (-10%)
                              </button>
                            </div>
                          ) : (
                            <span className={`text-[11px] font-black ${member.showed_up ? 'text-emerald-800' : 'text-rose-700'}`}>
                              {member.showed_up ? '✓ Confirmed (+25🪙)' : '⚠ Ghosted (-10% penalty)'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Pending Applicants */}
              {isCreator && !isLocked && pendingApplicants.length > 0 && (
                <div>
                  <div className="text-xs font-black text-black mb-2">
                    Pending Applicant Pitches ({pendingApplicants.length})
                  </div>
                  <div className="space-y-2">
                    {pendingApplicants.map(applicant => (
                      <div key={applicant.id} className="p-3 bg-[#fffbeb] border-2 border-black rounded-xl">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-black text-xs text-black">@{applicant.user_alias}</span>
                              <span className="text-[10px] font-bold text-slate-700">{applicant.user_cohort}</span>
                              <span className="text-[10px] text-emerald-800 font-black">
                                {applicant.user_reliability}% Rel.
                              </span>
                            </div>
                            <div className="text-xs text-slate-800 font-semibold mt-1 italic">
                              &ldquo;{applicant.pitch}&rdquo;
                            </div>
                          </div>
                          <button
                            onClick={() => acceptSquadApplicant(thread.id, applicant.id)}
                            className="px-3 py-1 bg-[#4ade80] hover:bg-[#1ac2ff] text-black border-2 border-black shadow-[2px_2px_0_#000] rounded-lg text-xs font-black transition-all flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Accept
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Lock Squad Action for Creator */}
              {isCreator && !isLocked && (
                <div className="p-4 bg-[#e0f2fe] border-2 border-black rounded-xl space-y-2 text-center">
                  <div className="text-xs font-black text-black">Ready to lock the squad?</div>
                  <p className="text-[11px] text-slate-800 font-semibold">
                    Locking unmasks real legal names + Reg Nos exclusively to teammates so you can coordinate in person.
                  </p>
                  <button
                    onClick={() => lockSquad(thread.id)}
                    className="unisec-neo-window-btn w-full justify-center"
                  >
                    <Lock className="w-4 h-4" />
                    Lock Squad &amp; Reveal Real Identities
                  </button>
                </div>
              )}

              {/* Post-Connection Mission & Competitive Arena Handoff */}
              {isLocked && isMember && (
                <div className="p-4 bg-[#ffd400] border-2 border-black shadow-[4px_4px_0_#000] rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-anime font-black text-black flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-black" />
                      Post-Connection Mission
                    </span>
                    <span className="text-[10px] font-mono-code text-black bg-[#9eff00] border border-black px-2 py-0.5 rounded font-black">
                      {acceptedMembers.filter(m => m.showed_up === true).length}/{acceptedMembers.length} Checked In
                    </span>
                  </div>
                  <p className="text-[11px] text-black font-semibold leading-relaxed">
                    Your squad is locked. Head into the Quick Storm Arena together to earn 🪙 Coins and boost Department Wars standings.
                  </p>
                  {onShipToArena && (
                    <button
                      onClick={() => {
                        onClose();
                        onShipToArena(thread);
                      }}
                      className="w-full py-2.5 rounded-xl bg-white hover:bg-[#9eff00] border-2 border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      Launch Quick Storm Arena →
                    </button>
                  )}
                </div>
              )}

              {/* Apply Form for non-members */}
              {!isCreator && !isMember && !hasApplied && !isLocked && (
                <form onSubmit={handleApply} className="p-4 bg-white border-2 border-black rounded-xl space-y-3">
                  <div className="text-xs font-black text-black flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-black" />
                    Apply Under Alias (@{currentUser.alias})
                  </div>
                  <textarea
                    placeholder="Give your 1-line pitch (e.g., 'Have 2 years React experience + finished SIH runner up last year')"
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    rows={3}
                    className="w-full bg-[#f4f4f0] border-2 border-black rounded-lg p-2.5 text-xs font-bold text-black placeholder-slate-500 focus:outline-none focus:bg-white"
                    required
                  />
                  <button
                    type="submit"
                    className="unisec-neo-window-btn !mt-0 w-full justify-center"
                  >
                    Send Squad Pitch
                  </button>
                </form>
              )}

              {hasApplied && !isMember && (
                <div className="p-3 bg-[#ffd400] border-2 border-black rounded-xl text-xs text-black text-center font-black">
                  ⏳ Application sent! Waiting for squad creator @{thread.creator_alias} to review.
                </div>
              )}

              {applySuccess && (
                <div className="p-3 bg-[#9eff00] border-2 border-black rounded-lg text-xs text-black text-center font-black">
                  ✓ Application submitted! Squad creator will review your pitch.
                </div>
              )}
            </>
          ) : (
            /* Squad Group Chat */
            <div className="flex flex-col h-full space-y-3">
              <div className="flex-1 space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-600 font-bold">
                    No messages in squad chat yet. Say hi to your team!
                  </div>
                ) : (
                  messages.map(msg => {
                    const isOwn = msg.sender_id === currentUser.id;
                    const isSystem = msg.sender_id === 'system';

                    if (isSystem) {
                      return (
                        <div key={msg.id} className="p-2.5 bg-[#ffd400] border-2 border-black rounded-xl text-center text-xs text-black font-black">
                          {msg.content}
                        </div>
                      );
                    }

                    return (
                      <div key={msg.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                        <div className="text-[10px] text-slate-700 font-bold mb-0.5 px-1">
                          @{msg.sender_alias}
                        </div>
                        <div className={`p-2.5 rounded-xl text-xs max-w-[85%] border-2 border-black font-semibold ${
                          isOwn 
                            ? 'bg-[#9eff00] text-black rounded-tr-none' 
                            : 'bg-white text-black rounded-tl-none'
                        }`}>
                          {msg.content}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendChat} className="flex gap-2 pt-2 border-t-2 border-black/15">
                <input
                  type="text"
                  placeholder="Coordinate with teammates..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-bold text-black placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-black rounded-xl text-xs font-black transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
