import React, { useState } from 'react';
import { X, Play, Trophy, Heart, Coins, Dices, ShieldAlert, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';

interface PlayableGameModalProps {
  tableName: string;
  onClose: () => void;
}

interface UnoCard {
  id: number;
  label: string;
  suit: 'blue' | 'red' | 'amber' | 'wild';
  value: string;
  bgClass: string;
  isWild: boolean;
}

const UNO_DECK_POOL: Omit<UnoCard, 'id'>[] = [
  { label: 'Blue 7', suit: 'blue', value: '7', bgClass: 'bg-[#2563eb] text-white', isWild: false },
  { label: 'Blue 3', suit: 'blue', value: '3', bgClass: 'bg-[#2563eb] text-white', isWild: false },
  { label: 'Red 7', suit: 'red', value: '7', bgClass: 'bg-[#ef4444] text-white', isWild: false },
  { label: 'Red 4', suit: 'red', value: '4', bgClass: 'bg-[#ef4444] text-white', isWild: false },
  { label: 'Amber 4', suit: 'amber', value: '4', bgClass: 'bg-[#f59e0b] text-black', isWild: false },
  { label: 'Amber 9', suit: 'amber', value: '9', bgClass: 'bg-[#f59e0b] text-black', isWild: false },
  { label: 'Attendance Skip', suit: 'wild', value: 'SKIP', bgClass: 'bg-[#9eff00] text-black', isWild: true },
  { label: 'Re-Exam Draw +2', suit: 'wild', value: 'DRAW', bgClass: 'bg-[#c084fc] text-black', isWild: true },
];

const PIP_MAP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const DiceFace: React.FC<{ value: number; accent?: 'yellow' | 'white' }> = ({ value, accent = 'white' }) => {
  const pips = PIP_MAP[value] || [4];
  return (
    <div
      className={`w-14 h-14 rounded-xl border-[3px] border-black shadow-[3px_3px_0_#000] p-2 grid grid-cols-3 grid-rows-3 gap-1 ${
        accent === 'yellow' ? 'bg-[#ffd400]' : 'bg-white'
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {pips.includes(idx) && <span className="w-2.5 h-2.5 rounded-full bg-black block" />}
        </div>
      ))}
    </div>
  );
};

export const PlayableGameModal: React.FC<PlayableGameModalProps> = ({ tableName, onClose }) => {
  const { currentUser, deductCoins, addCoins } = useUni();

  const [isStakesMode, setIsStakesMode] = useState(false);
  const [stakeAmount, setStakeAmount] = useState(25);
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'ended'>('lobby');
  const [roundLog, setRoundLog] = useState<string[]>([]);
  const [winnerMessage, setWinnerMessage] = useState<string | null>(null);
  const [didWin, setDidWin] = useState(false);

  // 1. Quick Dice Duel (Best of 3)
  const [diceRound, setDiceRound] = useState(1);
  const [diceScores, setDiceScores] = useState({ you: 0, rival: 0 });
  const [myDice, setMyDice] = useState<[number, number]>([6, 4]);
  const [rivalDice, setRivalDice] = useState<[number, number]>([3, 5]);
  const [isRolling, setIsRolling] = useState(false);

  // 2. Campus UNO
  const [unoHand, setUnoHand] = useState<UnoCard[]>([]);
  const [unoDiscard, setUnoDiscard] = useState<Omit<UnoCard, 'id'>>(UNO_DECK_POOL[1]);
  const [peerCardCount, setPeerCardCount] = useState(4);
  const [unoTurnLock, setUnoTurnLock] = useState(false);

  // 3. Bluff Bar (Multi-round survival + Call Liar)
  const [bluffPhase, setBluffPhase] = useState<'your_play' | 'call_rival'>('your_play');
  const [targetRank, setTargetRank] = useState<'King' | 'Queen' | 'Ace'>('King');
  const [playerBluffHand, setPlayerBluffHand] = useState<string[]>([]);
  const [rivalClaimTruth, setRivalClaimTruth] = useState<boolean>(true);
  const [bluffLives, setBluffLives] = useState({ you: 2, rival: 2 });

  // 4. Coup / Mafia (2 Hearts Influence + Coins + Challenge)
  const [coupState, setCoupState] = useState({
    youHearts: 2,
    rivalHearts: 2,
    youCoins: 2,
    rivalCoins: 2,
    youSecretRole: 'Dean' as 'Dean' | 'Hacker' | 'Pro-VC',
    rivalPendingClaim: null as null | { claimedRole: 'Dean' | 'Hacker'; isTruth: boolean; effectText: string },
  });

  const makeCard = (offset: number): UnoCard => {
    const pick = UNO_DECK_POOL[Math.floor(Math.random() * UNO_DECK_POOL.length)];
    return { ...pick, id: Date.now() + offset + Math.random() };
  };

  const resetAllGames = () => {
    // Dice reset
    setDiceRound(1);
    setDiceScores({ you: 0, rival: 0 });
    setMyDice([4, 2]);
    setRivalDice([3, 3]);
    setIsRolling(false);

    // UNO reset
    const starterDiscard = UNO_DECK_POOL[1]; // Blue 3
    setUnoDiscard(starterDiscard);
    setUnoHand([
      { ...UNO_DECK_POOL[0], id: 101 }, // Blue 7 (matches blue)
      { ...UNO_DECK_POOL[2], id: 102 }, // Red 7
      { ...UNO_DECK_POOL[4], id: 103 }, // Amber 4
      { ...UNO_DECK_POOL[6], id: 104 }, // Attendance Skip (Wild)
    ]);
    setPeerCardCount(4);
    setUnoTurnLock(false);

    // Bluff Bar reset
    setBluffPhase('your_play');
    setTargetRank('King');
    setPlayerBluffHand(['King', 'Queen', 'Ace', 'King']);
    setBluffLives({ you: 2, rival: 2 });

    // Coup reset
    const roles: Array<'Dean' | 'Hacker' | 'Pro-VC'> = ['Dean', 'Hacker', 'Pro-VC'];
    setCoupState({
      youHearts: 2,
      rivalHearts: 2,
      youCoins: 2,
      rivalCoins: 2,
      youSecretRole: roles[Math.floor(Math.random() * roles.length)],
      rivalPendingClaim: null,
    });
  };

  const startMatch = () => {
    if (isStakesMode) {
      if (currentUser.coin_balance < stakeAmount) {
        alert('Insufficient Coins in balance for this stake pot!');
        return;
      }
      const locked = deductCoins(stakeAmount, `Locked into ${tableName} Pot`);
      if (!locked) return;
    }

    sounds.playClick();
    resetAllGames();
    setGameState('playing');
    setDidWin(false);
    setRoundLog([`Match live • ${isStakesMode ? `${stakeAmount * 2} 🪙 Pot` : 'Chill Match'}`]);
    setWinnerMessage(null);
  };

  const concludeGame = (isWinner: boolean, reason: string) => {
    setGameState('ended');
    setDidWin(isWinner);
    const pot = stakeAmount * 2;

    if (isWinner) {
      sounds.playCoin();
      if (isStakesMode) {
        addCoins(pot, `Won ${tableName} Pot!`);
      }
      setWinnerMessage(`VICTORY! ${reason} ${isStakesMode ? `(+${pot} 🪙)` : ''}`);
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.5 } });
    } else {
      setWinnerMessage(`DEFEAT. ${reason} ${isStakesMode ? `Rival won ${pot} 🪙.` : ''}`);
    }
  };

  // --- 1. QUICK DICE DUEL (BEST OF 3) ---
  const rollDiceDuel = () => {
    if (isRolling) return;
    sounds.playClick();
    setIsRolling(true);

    setTimeout(() => {
      const y1 = Math.floor(Math.random() * 6) + 1;
      const y2 = Math.floor(Math.random() * 6) + 1;
      const r1 = Math.floor(Math.random() * 6) + 1;
      const r2 = Math.floor(Math.random() * 6) + 1;
      const yTot = y1 + y2;
      const rTot = r1 + r2;

      setMyDice([y1, y2]);
      setRivalDice([r1, r2]);
      setIsRolling(false);

      if (yTot === rTot) {
        setRoundLog((l) => [...l, `Round ${diceRound}: Tie (${yTot} vs ${rTot}) — Roll again!`]);
        return;
      }

      const youWonRound = yTot > rTot;
      const nextScores = {
        you: diceScores.you + (youWonRound ? 1 : 0),
        rival: diceScores.rival + (youWonRound ? 0 : 1),
      };
      setDiceScores(nextScores);
      setRoundLog((l) => [
        ...l,
        `Round ${diceRound}: You (${yTot}) vs Rival (${rTot}) → ${youWonRound ? 'You take point!' : 'Rival takes point'}`,
      ]);

      if (nextScores.you >= 2) {
        concludeGame(true, `Won Dice Duel ${nextScores.you}–${nextScores.rival}!`);
      } else if (nextScores.rival >= 2) {
        concludeGame(false, `Rival took the Best-of-3 (${nextScores.rival}–${nextScores.you}).`);
      } else {
        setDiceRound((r) => r + 1);
      }
    }, 350);
  };

  // --- 2. CAMPUS UNO (REAL MATCH RULES + DRAW + WIN/LOSS) ---
  const isUnoCardPlayable = (card: UnoCard) =>
    card.isWild || card.suit === unoDiscard.suit || card.value === unoDiscard.value;

  const triggerRivalUnoTurn = (skippedRival: boolean, drawPenalty: number) => {
    setUnoTurnLock(true);
    setTimeout(() => {
      if (skippedRival) {
        setRoundLog((l) => [...l, `Attendance Shortage! Rival turn skipped.`]);
        setUnoTurnLock(false);
        return;
      }

      if (drawPenalty > 0) {
        const nextCount = peerCardCount + drawPenalty;
        setPeerCardCount(nextCount);
        setRoundLog((l) => [...l, `Re-Exam Hit! Rival drew +${drawPenalty} cards (${nextCount} left).`]);
        setUnoTurnLock(false);
        return;
      }

      // Rival plays or draws
      const rivalCanPlay = Math.random() > 0.25;
      if (rivalCanPlay) {
        const nextCount = peerCardCount - 1;
        setPeerCardCount(nextCount);
        const randomCard = UNO_DECK_POOL[Math.floor(Math.random() * 6)];
        setUnoDiscard(randomCard);
        setRoundLog((l) => [...l, `Rival played [${randomCard.label}] (${nextCount} left).`]);
        if (nextCount <= 0) {
          concludeGame(false, 'Rival emptied their UNO hand first!');
          return;
        }
      } else {
        const nextCount = peerCardCount + 1;
        setPeerCardCount(nextCount);
        setRoundLog((l) => [...l, `Rival couldn't match & drew 1 card (${nextCount} left).`]);
      }
      setUnoTurnLock(false);
    }, 550);
  };

  const playUnoCard = (card: UnoCard) => {
    if (unoTurnLock || !isUnoCardPlayable(card)) return;
    sounds.playClick();

    // If wild, morph suit dynamically into a random color or keep pressure
    const nextDiscard = card.isWild
      ? { ...card, suit: (['blue', 'red', 'amber'] as const)[Math.floor(Math.random() * 3)] }
      : card;

    setUnoDiscard(nextDiscard);
    const remaining = unoHand.filter((c) => c.id !== card.id);
    setUnoHand(remaining);
    setRoundLog((l) => [...l, `You played [${card.label}].`]);

    if (remaining.length === 0) {
      concludeGame(true, 'UNO! You cleared your hand first!');
      return;
    }

    const isSkip = card.value === 'SKIP';
    const isDraw = card.value === 'DRAW';
    triggerRivalUnoTurn(isSkip, isDraw ? 2 : 0);
  };

  const drawUnoCard = () => {
    if (unoTurnLock) return;
    sounds.playClick();
    const drawn = makeCard(unoHand.length + 1);
    setUnoHand((prev) => [...prev, drawn]);
    setRoundLog((l) => [...l, `You drew [${drawn.label}].`]);
    triggerRivalUnoTurn(false, 0);
  };

  // --- 3. BLUFF BAR (MULTI-ROUND LIAR'S BAR) ---
  const playBluffCard = (card: string, idx: number) => {
    sounds.playClick();
    const remaining = playerBluffHand.filter((_, i) => i !== idx);
    setPlayerBluffHand(remaining);
    setRoundLog((l) => [...l, `You played a card face-down claiming "${targetRank}".`]);

    const rivalCallsLiar = Math.random() > 0.52;
    if (rivalCallsLiar) {
      if (card === targetRank) {
        const nextRivalLives = bluffLives.rival - 1;
        setBluffLives((b) => ({ ...b, rival: nextRivalLives }));
        setRoundLog((l) => [...l, `Rival called LIAR! Flip → ${card}! Rival loses a life.`]);
        if (nextRivalLives <= 0) {
          concludeGame(true, `Exposed Rival's false call! You survived Bluff Bar.`);
          return;
        }
      } else {
        const nextYouLives = bluffLives.you - 1;
        setBluffLives((b) => ({ ...b, you: nextYouLives }));
        setRoundLog((l) => [...l, `Rival called LIAR! Flip → ${card} (Not ${targetRank})! You lose a life.`]);
        if (nextYouLives <= 0) {
          concludeGame(false, `Caught bluffing with a ${card}!`);
          return;
        }
      }
    } else {
      setRoundLog((l) => [...l, `Rival trusted your ${targetRank} claim.`]);
    }

    if (remaining.length === 0) {
      concludeGame(true, `Emptied your entire hand cleanly!`);
      return;
    }

    // Rival plays next round for YOU to Trust or Call Liar!
    setRivalClaimTruth(Math.random() > 0.45);
    setBluffPhase('call_rival');
  };

  const resolveRivalBluff = (callLiar: boolean) => {
    sounds.playClick();
    if (!callLiar) {
      setRoundLog((l) => [...l, `You trusted Rival's ${targetRank} claim.`]);
    } else if (!rivalClaimTruth) {
      const nextRivalLives = bluffLives.rival - 1;
      setBluffLives((b) => ({ ...b, rival: nextRivalLives }));
      setRoundLog((l) => [...l, `LIAR CAUGHT! Rival bluffed! Rival loses 1 life.`]);
      if (nextRivalLives <= 0) {
        concludeGame(true, `Caught Rival bluffing & knocked them out!`);
        return;
      }
    } else {
      const nextYouLives = bluffLives.you - 1;
      setBluffLives((b) => ({ ...b, you: nextYouLives }));
      setRoundLog((l) => [...l, `Wrong call — Rival really played a ${targetRank}! You lose 1 life.`]);
      if (nextYouLives <= 0) {
        concludeGame(false, `Wrongly accused an honest play!`);
        return;
      }
    }

    const ranks: Array<'King' | 'Queen' | 'Ace'> = ['King', 'Queen', 'Ace'];
    setTargetRank(ranks[Math.floor(Math.random() * ranks.length)]);
    setBluffPhase('your_play');
  };

  // --- 4. COUP / MAFIA (INFLUENCE HEARTS + BLUFF CHALLENGE) ---
  const triggerRivalCoupTurn = (stateSnapshot: typeof coupState) => {
    // If rival has >= 4 coins, they expel!
    if (stateSnapshot.rivalCoins >= 4) {
      const nextYou = stateSnapshot.youHearts - 1;
      setCoupState({ ...stateSnapshot, rivalCoins: stateSnapshot.rivalCoins - 4, youHearts: nextYou });
      setRoundLog((l) => [...l, `Rival spent 4 🪙 on Pro-VC Expel! You lost 1 ♥.`]);
      if (nextYou <= 0) concludeGame(false, 'Rival eliminated both of your influence cards.');
      return;
    }

    const role = Math.random() > 0.5 ? 'Dean' : 'Hacker';
    const isTruth = Math.random() > 0.45;
    setCoupState({
      ...stateSnapshot,
      rivalPendingClaim: {
        claimedRole: role,
        isTruth,
        effectText: role === 'Dean' ? 'claims Dean (+3 🪙 Tax)' : 'claims Hacker (Steal 2 🪙)',
      },
    });
  };

  const takeCoupAction = (action: 'income' | 'dean_tax' | 'hacker_steal' | 'expel') => {
    sounds.playClick();
    if (action === 'expel') {
      if (coupState.youCoins < 4) return;
      const nextRival = coupState.rivalHearts - 1;
      const nextState = { ...coupState, youCoins: coupState.youCoins - 4, rivalHearts: nextRival };
      setCoupState(nextState);
      setRoundLog((l) => [...l, `You launched Pro-VC Expel (-4 🪙) → Rival loses 1 ♥!`]);
      if (nextRival <= 0) {
        concludeGame(true, `Eliminated Rival's last influence card!`);
        return;
      }
      triggerRivalCoupTurn(nextState);
      return;
    }

    if (action === 'income') {
      const nextState = { ...coupState, youCoins: coupState.youCoins + 1 };
      setCoupState(nextState);
      setRoundLog((l) => [...l, `You took Income (+1 🪙).`]);
      triggerRivalCoupTurn(nextState);
      return;
    }

    // Bluffable role action
    const claimed = action === 'dean_tax' ? 'Dean' : 'Hacker';
    const rivalChallenges = Math.random() > 0.62;
    if (rivalChallenges) {
      if (coupState.youSecretRole === claimed) {
        const nextRival = coupState.rivalHearts - 1;
        const gained = action === 'dean_tax' ? 3 : Math.min(2, coupState.rivalCoins);
        const nextState = {
          ...coupState,
          youCoins: coupState.youCoins + gained,
          rivalCoins: action === 'hacker_steal' ? Math.max(0, coupState.rivalCoins - 2) : coupState.rivalCoins,
          rivalHearts: nextRival,
        };
        setCoupState(nextState);
        setRoundLog((l) => [...l, `Rival challenged your ${claimed}! You proved it! Rival loses 1 ♥.`]);
        if (nextRival <= 0) {
          concludeGame(true, `Rival challenged your real ${claimed} and fell!`);
          return;
        }
        triggerRivalCoupTurn(nextState);
      } else {
        const nextYou = coupState.youHearts - 1;
        const nextState = { ...coupState, youHearts: nextYou };
        setCoupState(nextState);
        setRoundLog((l) => [...l, `Rival caught your ${claimed} bluff! You lost 1 ♥.`]);
        if (nextYou <= 0) {
          concludeGame(false, `Caught bluffing ${claimed}!`);
          return;
        }
        triggerRivalCoupTurn(nextState);
      }
    } else {
      const gained = action === 'dean_tax' ? 3 : Math.min(2, coupState.rivalCoins);
      const nextState = {
        ...coupState,
        youCoins: coupState.youCoins + gained,
        rivalCoins: action === 'hacker_steal' ? Math.max(0, coupState.rivalCoins - 2) : coupState.rivalCoins,
      };
      setCoupState(nextState);
      setRoundLog((l) => [...l, `Unchallenged ${claimed} (+${gained} 🪙).`]);
      triggerRivalCoupTurn(nextState);
    }
  };

  const resolveRivalCoupClaim = (challenge: boolean) => {
    const pending = coupState.rivalPendingClaim;
    if (!pending) return;
    sounds.playClick();

    if (!challenge) {
      const stolen = pending.claimedRole === 'Hacker' ? Math.min(2, coupState.youCoins) : 0;
      const gained = pending.claimedRole === 'Dean' ? 3 : stolen;
      setCoupState({
        ...coupState,
        youCoins: coupState.youCoins - stolen,
        rivalCoins: coupState.rivalCoins + gained,
        rivalPendingClaim: null,
      });
      setRoundLog((l) => [...l, `Allowed Rival's ${pending.claimedRole} (+${gained} 🪙).`]);
      return;
    }

    if (!pending.isTruth) {
      const nextRival = coupState.rivalHearts - 1;
      setCoupState({ ...coupState, rivalHearts: nextRival, rivalPendingClaim: null });
      setRoundLog((l) => [...l, `BUSTED! Rival bluffed ${pending.claimedRole} and lost 1 ♥!`]);
      if (nextRival <= 0) concludeGame(true, `Exposed Rival's final bluff!`);
    } else {
      const nextYou = coupState.youHearts - 1;
      const gained = pending.claimedRole === 'Dean' ? 3 : Math.min(2, coupState.youCoins);
      setCoupState({
        ...coupState,
        youHearts: nextYou,
        youCoins: Math.max(0, coupState.youCoins - (pending.claimedRole === 'Hacker' ? gained : 0)),
        rivalCoins: coupState.rivalCoins + gained,
        rivalPendingClaim: null,
      });
      setRoundLog((l) => [...l, `Wrong call — Rival really held ${pending.claimedRole}! You lost 1 ♥.`]);
      if (nextYou <= 0) concludeGame(false, `Wrongly challenged Rival's ${pending.claimedRole}.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-md overflow-hidden shadow-[10px_10px_0_#000] flex flex-col max-h-[90vh] text-black">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-black flex items-center justify-between bg-[#ffd400]">
          <div className="font-display font-black text-black text-2xl uppercase flex items-center gap-2">
            <span>{tableName}</span>
            <span className="text-[10px] font-mono-code text-black font-black px-2 py-0.5 rounded bg-white border border-black tracking-normal">
              TABLETOP
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 bg-[#fcfbf6]">
          {gameState === 'lobby' && (
            <div className="space-y-4">
              <div className="p-3 bg-white border-2 border-black rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-black">Match Mode</span>
                  <div className="flex items-center gap-1 bg-[#f4f4f0] p-1 rounded-lg border-2 border-black text-xs">
                    <button
                      onClick={() => setIsStakesMode(false)}
                      className={`px-2.5 py-1 rounded font-black transition-all cursor-pointer ${
                        !isStakesMode ? 'bg-black text-white' : 'text-black'
                      }`}
                    >
                      Chill (Free)
                    </button>
                    <button
                      onClick={() => setIsStakesMode(true)}
                      className={`px-2.5 py-1 rounded font-black transition-all cursor-pointer ${
                        isStakesMode ? 'bg-[#ffd400] border border-black text-black' : 'text-black'
                      }`}
                    >
                      Stakes 🪙
                    </button>
                  </div>
                </div>

                {isStakesMode && (
                  <div className="pt-2 border-t-2 border-black/15 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">Stake Wager</span>
                    <select
                      value={stakeAmount}
                      onChange={(e) => setStakeAmount(Number(e.target.value))}
                      className="bg-[#f4f4f0] border-2 border-black rounded px-2.5 py-1 text-black font-black"
                    >
                      <option value={10}>10 Coins (Pot: 20 🪙)</option>
                      <option value={25}>25 Coins (Pot: 50 🪙)</option>
                      <option value={50}>50 Coins (Pot: 100 🪙)</option>
                      <option value={100}>100 Coins (Pot: 200 🪙)</option>
                    </select>
                  </div>
                )}
              </div>

              <button onClick={startMatch} className="unisec-neo-window-btn w-full justify-center !mt-0">
                <Play className="w-4 h-4 fill-black" />
                {isStakesMode ? `Lock In & Play (${stakeAmount} 🪙)` : 'Start Match'}
              </button>
            </div>
          )}

          {gameState === 'playing' && (
            <div className="space-y-4">
              {/* 1. QUICK DICE DUEL */}
              {tableName.includes('Dice') && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-white border-2 border-black rounded-xl p-3 text-xs font-mono-code font-black">
                    <span className="bg-[#9eff00] px-2 py-0.5 rounded border border-black">YOU: {diceScores.you}</span>
                    <span>ROUND {diceRound} / BEST OF 3</span>
                    <span className="bg-[#ff66a3] px-2 py-0.5 rounded border border-black">RIVAL: {diceScores.rival}</span>
                  </div>

                  <div className="p-4 bg-white border-2 border-black rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-anime font-black">Your Throw ({myDice[0] + myDice[1]})</span>
                      <div className={`flex gap-2 ${isRolling ? 'animate-bounce' : ''}`}>
                        <DiceFace value={myDice[0]} accent="yellow" />
                        <DiceFace value={myDice[1]} accent="yellow" />
                      </div>
                    </div>

                    <div className="border-t-2 border-dashed border-black/15 pt-3 flex items-center justify-between">
                      <span className="text-xs font-anime font-black text-slate-700">Rival ({rivalDice[0] + rivalDice[1]})</span>
                      <div className={`flex gap-2 ${isRolling ? 'animate-bounce' : ''}`}>
                        <DiceFace value={rivalDice[0]} />
                        <DiceFace value={rivalDice[1]} />
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={rollDiceDuel}
                    disabled={isRolling}
                    className="unisec-neo-window-btn w-full justify-center !mt-0 disabled:opacity-60"
                  >
                    <Dices className="w-4 h-4" />
                    <span>{isRolling ? 'Rolling...' : `Roll Round ${diceRound}`}</span>
                  </button>
                </div>
              )}

              {/* 2. CAMPUS UNO */}
              {tableName.includes('UNO') && (
                <div className="space-y-3">
                  <div className="p-3 bg-white border-2 border-black rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className={`px-3 py-2 rounded-lg border-2 border-black font-anime font-black text-xs shadow-[2px_2px_0_#000] ${unoDiscard.bgClass}`}>
                        {unoDiscard.label}
                      </span>
                      <div className="text-[11px] font-mono-code font-bold text-slate-700">
                        Active Suit: <strong className="uppercase text-black">{unoDiscard.suit}</strong>
                      </div>
                    </div>
                    <div className="text-xs font-mono-code font-black bg-[#f4f4f0] border border-black px-2 py-1 rounded">
                      Rival: {peerCardCount} cards
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-black">Your Hand ({unoHand.length})</span>
                    <button
                      onClick={drawUnoCard}
                      disabled={unoTurnLock}
                      className="text-[11px] font-mono-code font-black px-2.5 py-1 rounded-lg bg-[#ffd400] hover:bg-[#9eff00] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer disabled:opacity-50"
                    >
                      + Draw Card
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {unoHand.map((card) => {
                      const playable = isUnoCardPlayable(card);
                      return (
                        <button
                          key={card.id}
                          onClick={() => playUnoCard(card)}
                          disabled={!playable || unoTurnLock}
                          className={`p-3 rounded-xl border-2 border-black shadow-[2px_2px_0_#000] text-xs font-anime font-black text-left transition-all ${card.bgClass} ${
                            playable && !unoTurnLock ? 'hover:-translate-y-0.5 cursor-pointer' : 'opacity-40 cursor-not-allowed'
                          }`}
                        >
                          {card.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. BLUFF BAR */}
              {tableName.includes('Bluff') && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-white border-2 border-black rounded-xl p-3 text-xs font-mono-code font-black">
                    <span>YOU: {'❤️'.repeat(bluffLives.you)}</span>
                    <span className="bg-[#ffd400] border border-black px-2 py-0.5 rounded">TARGET: {targetRank.toUpperCase()}</span>
                    <span>RIVAL: {'❤️'.repeat(bluffLives.rival)}</span>
                  </div>

                  {bluffPhase === 'your_play' ? (
                    <div className="space-y-2">
                      <div className="text-xs font-black text-black">Lay 1 card face-down (Bluff or Honest):</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {playerBluffHand.map((card, idx) => (
                          <button
                            key={idx}
                            onClick={() => playBluffCard(card, idx)}
                            className={`p-3 rounded-xl border-2 border-black shadow-[2px_2px_0_#000] font-anime font-black text-xs text-center transition-all cursor-pointer hover:-translate-y-0.5 ${
                              card === targetRank ? 'bg-[#9eff00] text-black' : 'bg-white hover:bg-[#ff66a3] text-black'
                            }`}
                          >
                            {card}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-[#ffe4e6] border-2 border-black rounded-xl space-y-3 text-center">
                      <div className="font-anime font-black text-sm text-black flex items-center justify-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-rose-700" />
                        Rival placed a card &amp; claims: &ldquo;{targetRank}&rdquo;!
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => resolveRivalBluff(false)}
                          className="py-2 rounded-xl bg-white hover:bg-[#9eff00] border-2 border-black shadow-[2px_2px_0_#000] font-anime font-black text-xs cursor-pointer"
                        >
                          Trust Claim
                        </button>
                        <button
                          onClick={() => resolveRivalBluff(true)}
                          className="py-2 rounded-xl bg-[#ff66a3] hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] font-anime font-black text-xs cursor-pointer"
                        >
                          Call LIAR!
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. COUP / MAFIA */}
              {tableName.includes('Coup') && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-code font-black">
                    <div className="p-2.5 rounded-xl bg-[#dcfce7] border-2 border-black flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        YOU <Heart className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />×{coupState.youHearts}
                      </span>
                      <span>🪙 {coupState.youCoins}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#ffe4e6] border-2 border-black flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        RIVAL <Heart className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />×{coupState.rivalHearts}
                      </span>
                      <span>🪙 {coupState.rivalCoins}</span>
                    </div>
                  </div>

                  <div className="px-3 py-1.5 rounded-lg bg-[#ffd400] border-2 border-black text-[11px] font-mono-code font-black flex items-center justify-between">
                    <span>Your Real Role: {coupState.youSecretRole}</span>
                    <span>(Bluff allowed!)</span>
                  </div>

                  {coupState.rivalPendingClaim ? (
                    <div className="p-3.5 rounded-xl bg-[#f3e8ff] border-2 border-black space-y-2.5 text-center">
                      <div className="font-anime font-black text-xs text-black">
                        Rival {coupState.rivalPendingClaim.effectText}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => resolveRivalCoupClaim(false)}
                          className="py-2 rounded-xl bg-white hover:bg-[#9eff00] border-2 border-black shadow-[2px_2px_0_#000] text-xs font-black cursor-pointer"
                        >
                          Allow
                        </button>
                        <button
                          onClick={() => resolveRivalCoupClaim(true)}
                          className="py-2 rounded-xl bg-[#ff66a3] hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-xs font-black cursor-pointer"
                        >
                          Call Bluff!
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => takeCoupAction('income')}
                        className="p-2.5 rounded-xl bg-white hover:bg-[#9eff00] border-2 border-black shadow-[2px_2px_0_#000] text-left text-xs font-black cursor-pointer"
                      >
                        <div>Income</div>
                        <div className="text-[10px] font-mono-code text-slate-600">+1 🪙 (Safe)</div>
                      </button>
                      <button
                        onClick={() => takeCoupAction('dean_tax')}
                        className="p-2.5 rounded-xl bg-white hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-left text-xs font-black cursor-pointer"
                      >
                        <div>Claim Dean</div>
                        <div className="text-[10px] font-mono-code text-slate-600">+3 🪙 Tax</div>
                      </button>
                      <button
                        onClick={() => takeCoupAction('hacker_steal')}
                        className="p-2.5 rounded-xl bg-white hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-left text-xs font-black cursor-pointer"
                      >
                        <div>Claim Hacker</div>
                        <div className="text-[10px] font-mono-code text-slate-600">Steal 2 🪙</div>
                      </button>
                      <button
                        onClick={() => takeCoupAction('expel')}
                        disabled={coupState.youCoins < 4}
                        className="p-2.5 rounded-xl bg-[#ff66a3] hover:bg-rose-400 disabled:opacity-40 border-2 border-black shadow-[2px_2px_0_#000] text-left text-xs font-black cursor-pointer"
                      >
                        <div>Pro-VC Expel</div>
                        <div className="text-[10px] font-mono-code text-black">-4 🪙 → -1 ♥</div>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Action Log */}
              <div className="p-2.5 bg-white border-2 border-black rounded-xl text-[11px] font-mono-code font-semibold space-y-1 max-h-28 overflow-y-auto text-slate-900">
                {roundLog.map((log, i) => (
                  <div key={i}>• {log}</div>
                ))}
              </div>
            </div>
          )}

          {gameState === 'ended' && (
            <div className="space-y-4 text-center py-2 animate-fade-in">
              <div
                className={`p-4 border-2 border-black shadow-[4px_4px_0_#000] rounded-2xl space-y-2 ${
                  didWin ? 'bg-[#9eff00]' : 'bg-[#ffe4e6]'
                }`}
              >
                {didWin ? (
                  <Trophy className="w-8 h-8 text-black mx-auto" />
                ) : (
                  <Sparkles className="w-8 h-8 text-black mx-auto" />
                )}
                <div className="font-anime font-black text-lg text-black">{winnerMessage}</div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    resetAllGames();
                    setGameState('lobby');
                  }}
                  className="unisec-neo-window-btn !mt-0 flex-1 justify-center"
                >
                  Play Again
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 bg-white hover:bg-[#ffd400] border-2 border-black text-xs font-black text-black rounded-xl cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
