import React, { useState } from 'react';
import {
  X,
  Play,
  Trophy,
  Heart,
  Coins,
  Dices,
  ShieldAlert,
  Sparkles,
  Crown,
  Skull,
  Landmark,
  Shield,
  Ban,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useUni } from '../../context/UniContext';
import { sounds } from '../../lib/soundEffects';
import { DiceDuel3DStage } from './DiceDuel3DStage';

interface PlayableGameModalProps {
  tableName: string;
  roomCode?: string;
  onClose: () => void;
}

type UnoSuit = 'red' | 'blue' | 'green' | 'amber' | 'wild';

interface UnoCard {
  id: number;
  label: string;
  suit: UnoSuit;
  value: string;
  isWild: boolean;
}

const UNO_SUIT_STYLE: Record<
  UnoSuit,
  { cardBg: string; ringBg: string; textMain: string; badge: string; name: string }
> = {
  red: {
    cardBg: 'bg-gradient-to-br from-[#ef4444] to-[#b91c1c]',
    ringBg: 'shadow-[0_0_24px_rgba(239,68,68,0.6)]',
    textMain: 'text-[#dc2626]',
    badge: 'bg-[#ef4444] text-white',
    name: 'Red',
  },
  blue: {
    cardBg: 'bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8]',
    ringBg: 'shadow-[0_0_24px_rgba(59,130,246,0.6)]',
    textMain: 'text-[#2563eb]',
    badge: 'bg-[#2563eb] text-white',
    name: 'Blue',
  },
  green: {
    cardBg: 'bg-gradient-to-br from-[#22c55e] to-[#15803d]',
    ringBg: 'shadow-[0_0_24px_rgba(34,197,94,0.6)]',
    textMain: 'text-[#16a34a]',
    badge: 'bg-[#16a34a] text-white',
    name: 'Green',
  },
  amber: {
    cardBg: 'bg-gradient-to-br from-[#facc15] to-[#d97706]',
    ringBg: 'shadow-[0_0_24px_rgba(250,204,21,0.65)]',
    textMain: 'text-[#b45309]',
    badge: 'bg-[#facc15] text-black',
    name: 'Yellow',
  },
  wild: {
    cardBg: 'bg-gradient-to-br from-[#1e293b] via-[#0f172a] to-[#020617]',
    ringBg: 'shadow-[0_0_24px_rgba(158,255,0,0.5)]',
    textMain: 'text-[#0f172a]',
    badge: 'bg-black text-[#9eff00]',
    name: 'Wild',
  },
};

const UNO_DECK_POOL: Omit<UnoCard, 'id'>[] = [
  { label: 'Blue 3', suit: 'blue', value: '3', isWild: false },
  { label: 'Blue 7', suit: 'blue', value: '7', isWild: false },
  { label: 'Blue 9', suit: 'blue', value: '9', isWild: false },
  { label: 'Red 3', suit: 'red', value: '3', isWild: false },
  { label: 'Red 7', suit: 'red', value: '7', isWild: false },
  { label: 'Red 5', suit: 'red', value: '5', isWild: false },
  { label: 'Green 4', suit: 'green', value: '4', isWild: false },
  { label: 'Green 7', suit: 'green', value: '7', isWild: false },
  { label: 'Green 8', suit: 'green', value: '8', isWild: false },
  { label: 'Yellow 4', suit: 'amber', value: '4', isWild: false },
  { label: 'Yellow 8', suit: 'amber', value: '8', isWild: false },
  { label: 'Yellow 5', suit: 'amber', value: '5', isWild: false },
  { label: 'Attendance Skip', suit: 'blue', value: '⊘', isWild: false },
  { label: 'Canteen Reverse', suit: 'red', value: '⇄', isWild: false },
  { label: 'Draw +2', suit: 'green', value: '+2', isWild: false },
  { label: 'Wild Switch', suit: 'wild', value: '✦', isWild: true },
  { label: 'Wild Draw +2', suit: 'wild', value: '+2✦', isWild: true },
];

// Authentic Visual UNO Card Component
const UnoCardVisual: React.FC<{
  card: Omit<UnoCard, 'id'>;
  playable?: boolean;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  className?: string;
}> = ({ card, playable = true, size = 'md', disabled = false, onClick, style, className = '' }) => {
  const palette = UNO_SUIT_STYLE[card.suit];
  const dims =
    size === 'sm'
      ? 'w-14 h-20 rounded-xl p-1'
      : size === 'lg'
      ? 'w-24 h-36 rounded-2xl p-1.5'
      : 'w-[74px] h-[110px] sm:w-[82px] sm:h-[120px] rounded-xl p-1.5';

  const cornerText = size === 'sm' ? 'text-[10px]' : size === 'lg' ? 'text-sm' : 'text-xs';
  const centerText =
    card.value.length > 2
      ? size === 'lg'
        ? 'text-xl'
        : 'text-base'
      : size === 'lg'
      ? 'text-4xl'
      : 'text-2xl sm:text-3xl';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={style}
      title={card.label}
      className={`${dims} bg-white border-[3px] border-black shadow-[4px_6px_0_rgba(0,0,0,0.85)] relative select-none transition-all duration-200 ${
        onClick && playable && !disabled
          ? 'cursor-pointer hover:-translate-y-4 hover:scale-110 hover:z-30'
          : onClick
          ? 'cursor-not-allowed opacity-45 grayscale-[25%]'
          : ''
      } ${className}`}
    >
      <div className={`w-full h-full rounded-lg ${palette.cardBg} border-2 border-black relative overflow-hidden flex items-center justify-center`}>
        {/* Top-left corner pip */}
        <span className={`absolute top-1 left-1.5 font-display font-black leading-none text-white drop-shadow-[1px_1px_0_#000] ${cornerText}`}>
          {card.value}
        </span>
        {/* Classic tilted white oval */}
        <div
          className={`w-[82%] h-[58%] rounded-[100%] border-2 border-black -rotate-12 flex items-center justify-center shadow-inner ${
            card.isWild
              ? 'bg-gradient-to-tr from-[#ef4444] via-[#facc15] to-[#3b82f6]'
              : 'bg-white'
          }`}
        >
          <span
            className={`font-display font-black leading-none rotate-12 ${centerText} ${
              card.isWild ? 'text-white drop-shadow-[2px_2px_0_#000]' : palette.textMain
            }`}
          >
            {card.value}
          </span>
        </div>
        {/* Bottom-right corner pip */}
        <span className={`absolute bottom-1 right-1.5 font-display font-black leading-none rotate-180 text-white drop-shadow-[1px_1px_0_#000] ${cornerText}`}>
          {card.value}
        </span>
      </div>
    </button>
  );
};

// UNO Card Back (For Draw Deck & Rival Hand Fan)
const UnoCardBack: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  style?: React.CSSProperties;
  className?: string;
  label?: string;
}> = ({ size = 'md', onClick, style, className = '', label = 'UNO' }) => {
  const dims =
    size === 'sm'
      ? 'w-9 h-14 rounded-lg p-1'
      : size === 'lg'
      ? 'w-24 h-36 rounded-2xl p-1.5'
      : 'w-[74px] h-[110px] sm:w-[82px] sm:h-[120px] rounded-xl p-1.5';

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      style={style}
      className={`${dims} bg-white border-[3px] border-black shadow-[3px_5px_0_rgba(0,0,0,0.85)] relative select-none transition-transform ${
        onClick ? 'cursor-pointer hover:-translate-y-1.5 active:translate-y-0' : ''
      } ${className}`}
    >
      <div className="w-full h-full rounded-lg bg-[#0b0f17] border-2 border-black flex items-center justify-center relative overflow-hidden">
        <div className="w-[82%] h-[54%] rounded-[100%] bg-[#ef4444] border-2 border-black -rotate-12 flex items-center justify-center">
          <span
            className={`font-display font-black tracking-wider text-[#ffd400] drop-shadow-[1px_1px_0_#000] ${
              size === 'sm' ? 'text-[9px]' : 'text-lg'
            }`}
          >
            {label}
          </span>
        </div>
      </div>
    </Tag>
  );
};

// Realistic Poker Card (Bluff Bar)
const RANK_META: Record<string, { short: string; suit: string; red: boolean }> = {
  Ace: { short: 'A', suit: '♦', red: true },
  King: { short: 'K', suit: '♠', red: false },
  Queen: { short: 'Q', suit: '♥', red: true },
};

const PokerCardVisual: React.FC<{
  rank: string;
  highlighted?: boolean;
  onClick?: () => void;
  size?: 'md' | 'lg';
  style?: React.CSSProperties;
}> = ({ rank, highlighted = false, onClick, size = 'md', style }) => {
  const meta = RANK_META[rank] || { short: rank[0], suit: '♠', red: false };
  const color = meta.red ? 'text-[#dc2626]' : 'text-[#0b0f17]';
  const dims = size === 'lg' ? 'w-24 h-36 rounded-2xl' : 'w-[76px] h-[112px] rounded-xl';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      style={style}
      className={`${dims} bg-[#fcfbf6] border-[3px] border-black shadow-[4px_6px_0_rgba(0,0,0,0.85)] relative p-1.5 flex flex-col items-center justify-center transition-all duration-200 select-none ${
        onClick ? 'cursor-pointer hover:-translate-y-4 hover:scale-110 hover:z-30' : 'cursor-default'
      } ${highlighted ? 'ring-4 ring-[#9eff00]' : ''}`}
    >
      <div className={`absolute top-1 left-1.5 flex flex-col items-center leading-none font-display font-black ${color}`}>
        <span className="text-sm">{meta.short}</span>
        <span className="text-xs">{meta.suit}</span>
      </div>
      <div className={`text-4xl leading-none font-display font-black ${color}`}>{meta.suit}</div>
      <div className={`text-[10px] font-mono-code font-black uppercase mt-0.5 ${color}`}>{rank}</div>
      <div className={`absolute bottom-1 right-1.5 flex flex-col items-center leading-none font-display font-black rotate-180 ${color}`}>
        <span className="text-sm">{meta.short}</span>
        <span className="text-xs">{meta.suit}</span>
      </div>
    </button>
  );
};

const PokerCardBack: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const dims =
    size === 'sm' ? 'w-9 h-14 rounded-lg' : size === 'lg' ? 'w-24 h-36 rounded-2xl' : 'w-[76px] h-[112px] rounded-xl';
  return (
    <div
      className={`${dims} bg-white border-[3px] border-black shadow-[3px_5px_0_rgba(0,0,0,0.85)] p-1.5 flex items-center justify-center ${className}`}
    >
      <div
        className="w-full h-full rounded-lg border-2 border-black bg-[#991b1b] flex items-center justify-center"
        style={{
          backgroundImage: 'repeating-linear-gradient(45deg, #991b1b 0 6px, #7f1d1d 6px 12px)',
        }}
      >
        <div className="w-7 h-7 rounded-full border-2 border-[#ffd400] bg-[#450a0a] flex items-center justify-center text-[#ffd400] text-xs font-black">
          ✦
        </div>
      </div>
    </div>
  );
};

// Character Role Card (Coup / Mafia)
const COUP_ROLE_META: Record<
  'Dean' | 'Hacker' | 'Pro-VC',
  { power: string; bg: string; badge: string; Icon: React.ElementType }
> = {
  Dean: {
    power: '+3 🪙 Tax',
    bg: 'bg-gradient-to-br from-[#fef08a] to-[#eab308]',
    badge: 'DEAN',
    Icon: Landmark,
  },
  Hacker: {
    power: 'Steal 2 🪙',
    bg: 'bg-gradient-to-br from-[#67e8f9] to-[#0284c7]',
    badge: 'HACKER',
    Icon: Skull,
  },
  'Pro-VC': {
    power: 'Block / Expel',
    bg: 'bg-gradient-to-br from-[#f9a8d4] to-[#be185d]',
    badge: 'PRO-VC',
    Icon: Shield,
  },
};

const CoupInfluenceCard: React.FC<{
  role?: 'Dean' | 'Hacker' | 'Pro-VC';
  faceDown?: boolean;
  eliminated?: boolean;
  label?: string;
}> = ({ role = 'Dean', faceDown = false, eliminated = false, label }) => {
  const meta = COUP_ROLE_META[role];
  const Icon = meta.Icon;

  if (eliminated) {
    return (
      <div className="w-20 h-28 rounded-xl bg-slate-800 border-[3px] border-black p-1.5 flex flex-col items-center justify-center text-slate-400 opacity-65 shadow-[3px_4px_0_#000]">
        <Ban className="w-6 h-6 text-rose-500 mb-1" />
        <span className="text-[9px] font-mono-code font-black uppercase text-rose-400">Exiled</span>
      </div>
    );
  }

  if (faceDown) {
    return (
      <div className="w-20 h-28 rounded-xl bg-[#0f172a] border-[3px] border-black p-1.5 shadow-[3px_5px_0_rgba(0,0,0,0.85)] flex items-center justify-center">
        <div className="w-full h-full rounded-lg border-2 border-[#ffd400]/70 bg-[#1e1b4b] flex flex-col items-center justify-center gap-1">
          <Crown className="w-5 h-5 text-[#ffd400]" />
          <span className="text-[9px] font-mono-code font-black text-[#ffd400]">
            {label || 'SECRET'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-22 sm:w-24 h-28 sm:h-32 rounded-xl border-[3px] border-black shadow-[4px_6px_0_rgba(0,0,0,0.85)] p-1.5 bg-white`}
    >
      <div className={`w-full h-full rounded-lg border-2 border-black ${meta.bg} p-1.5 flex flex-col items-center justify-between text-black`}>
        <span className="text-[9px] font-mono-code font-black bg-black text-white px-1.5 py-0.2 rounded">
          {meta.badge}
        </span>
        <Icon className="w-7 h-7 text-black" />
        <span className="text-[9px] font-mono-code font-black text-center leading-tight">
          {meta.power}
        </span>
      </div>
    </div>
  );
};

export const PlayableGameModal: React.FC<PlayableGameModalProps> = ({ tableName, roomCode, onClose }) => {
  const { currentUser, deductCoins, addCoins } = useUni();

  const [isStakesMode, setIsStakesMode] = useState(false);
  const [stakeAmount, setStakeAmount] = useState(25);
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'ended'>('lobby');
  const [statusCue, setStatusCue] = useState<string>('Table ready — make your move!');
  const [winnerMessage, setWinnerMessage] = useState<string | null>(null);
  const [didWin, setDidWin] = useState(false);

  // 1. Quick Dice Duel
  const [diceRound, setDiceRound] = useState(1);
  const [diceScores, setDiceScores] = useState({ you: 0, rival: 0 });
  const [myDice, setMyDice] = useState<[number, number]>([6, 4]);
  const [rivalDice, setRivalDice] = useState<[number, number]>([3, 5]);
  const [isRolling, setIsRolling] = useState(false);

  // 2. Campus UNO
  const [unoHand, setUnoHand] = useState<UnoCard[]>([]);
  const [unoDiscard, setUnoDiscard] = useState<Omit<UnoCard, 'id'>>(UNO_DECK_POOL[0]);
  const [activeSuit, setActiveSuit] = useState<Exclude<UnoSuit, 'wild'>>('blue');
  const [peerCardCount, setPeerCardCount] = useState(5);
  const [unoTurnLock, setUnoTurnLock] = useState(false);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);

  // 3. Bluff Bar
  const [bluffPhase, setBluffPhase] = useState<'your_play' | 'call_rival' | 'revealing'>('your_play');
  const [targetRank, setTargetRank] = useState<'King' | 'Queen' | 'Ace'>('King');
  const [playerBluffHand, setPlayerBluffHand] = useState<string[]>([]);
  const [rivalClaimTruth, setRivalClaimTruth] = useState<boolean>(true);
  const [bluffLives, setBluffLives] = useState({ you: 2, rival: 2 });
  const [tablePileCount, setTablePileCount] = useState(0);
  const [revealedBluffCard, setRevealedBluffCard] = useState<{
    rank: string;
    flipped: boolean;
    verdict: string;
    isHonest: boolean;
  } | null>(null);

  // 4. Coup / Mafia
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
    setDiceRound(1);
    setDiceScores({ you: 0, rival: 0 });
    setMyDice([4, 2]);
    setRivalDice([3, 3]);
    setIsRolling(false);

    const starter = UNO_DECK_POOL[0]; // Blue 3
    setUnoDiscard(starter);
    setActiveSuit('blue');
    setPendingWildCard(null);
    setUnoHand([
      { ...UNO_DECK_POOL[1], id: 101 }, // Blue 7
      { ...UNO_DECK_POOL[4], id: 102 }, // Red 7
      { ...UNO_DECK_POOL[6], id: 103 }, // Green 4
      { ...UNO_DECK_POOL[9], id: 104 }, // Yellow 4
      { ...UNO_DECK_POOL[12], id: 105 }, // Attendance Skip (Blue)
      { ...UNO_DECK_POOL[15], id: 106 }, // Wild Switch
    ]);
    setPeerCardCount(5);
    setUnoTurnLock(false);

    setBluffPhase('your_play');
    setTargetRank('King');
    setPlayerBluffHand(['King', 'Queen', 'Ace', 'King', 'Queen']);
    setBluffLives({ you: 2, rival: 2 });
    setTablePileCount(0);
    setRevealedBluffCard(null);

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
    setStatusCue(isStakesMode ? `Stakes live: ${stakeAmount * 2} 🪙 Pot on the felt!` : 'Chill tabletop match — your move!');
    setWinnerMessage(null);
  };

  const concludeGame = (isWinner: boolean, reason: string) => {
    setGameState('ended');
    setDidWin(isWinner);
    const pot = stakeAmount * 2;

    if (isWinner) {
      sounds.playCoin();
      if (isStakesMode) addCoins(pot, `Won ${tableName} Pot!`);
      setWinnerMessage(`VICTORY! ${reason} ${isStakesMode ? `(+${pot} 🪙)` : ''}`);
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.5 } });
    } else {
      setWinnerMessage(`DEFEAT. ${reason} ${isStakesMode ? `Rival won ${pot} 🪙.` : ''}`);
    }
  };

  // --- 1. QUICK DICE DUEL ---
  const rollDiceDuel = () => {
    if (isRolling) return;
    sounds.playClick();
    setIsRolling(true);
    setStatusCue('Rolling 3D dice across the felt...');

    const y1 = Math.floor(Math.random() * 6) + 1;
    const y2 = Math.floor(Math.random() * 6) + 1;
    const r1 = Math.floor(Math.random() * 6) + 1;
    const r2 = Math.floor(Math.random() * 6) + 1;

    setTimeout(() => {
      setMyDice([y1, y2]);
      setRivalDice([r1, r2]);
      setIsRolling(false);

      const yTot = y1 + y2;
      const rTot = r1 + r2;

      if (yTot === rTot) {
        setStatusCue(`Tie (${yTot} vs ${rTot}) — Tap tray to roll again!`);
        return;
      }

      const youWonRound = yTot > rTot;
      const nextScores = {
        you: diceScores.you + (youWonRound ? 1 : 0),
        rival: diceScores.rival + (youWonRound ? 0 : 1),
      };
      setDiceScores(nextScores);
      setStatusCue(youWonRound ? `You won Round ${diceRound} (${yTot} vs ${rTot})!` : `Rival took Round ${diceRound} (${rTot} vs ${yTot}).`);

      if (nextScores.you >= 2) {
        concludeGame(true, `Won 3D Dice Duel ${nextScores.you}–${nextScores.rival}!`);
      } else if (nextScores.rival >= 2) {
        concludeGame(false, `Rival won Best-of-3 (${nextScores.rival}–${nextScores.you}).`);
      } else {
        setDiceRound((r) => r + 1);
      }
    }, 520);
  };

  // --- 2. CAMPUS UNO ---
  const isUnoCardPlayable = (card: UnoCard) =>
    card.isWild || card.suit === activeSuit || card.value === unoDiscard.value;

  const triggerRivalUnoTurn = (
    currentSuit: Exclude<UnoSuit, 'wild'>,
    currentValue: string,
    skippedRival: boolean,
    drawPenalty: number
  ) => {
    setUnoTurnLock(true);
    setTimeout(() => {
      if (skippedRival) {
        setStatusCue('Attendance Skip! Rival missed turn — play again!');
        setUnoTurnLock(false);
        return;
      }
      if (drawPenalty > 0) {
        const nextCount = peerCardCount + drawPenalty;
        setPeerCardCount(nextCount);
        setStatusCue(`Rival hit with +${drawPenalty} cards (${nextCount} in hand). Your move!`);
        setUnoTurnLock(false);
        return;
      }

      const validNonWilds = UNO_DECK_POOL.filter(
        (c) => !c.isWild && (c.suit === currentSuit || c.value === currentValue)
      );
      if (validNonWilds.length > 0 && Math.random() > 0.2) {
        const nextCount = peerCardCount - 1;
        setPeerCardCount(nextCount);
        const picked = validNonWilds[Math.floor(Math.random() * validNonWilds.length)];
        setUnoDiscard(picked);
        setActiveSuit(picked.suit as Exclude<UnoSuit, 'wild'>);
        setStatusCue(`Rival dropped ${picked.label}. Your turn!`);
        if (nextCount <= 0) {
          concludeGame(false, 'Rival played their final UNO card first!');
          return;
        }
      } else {
        const nextCount = peerCardCount + 1;
        setPeerCardCount(nextCount);
        setStatusCue(`Rival had no match and drew from deck (${nextCount} cards).`);
      }
      setUnoTurnLock(false);
    }, 620);
  };

  const commitUnoPlay = (card: UnoCard, chosenSuit: Exclude<UnoSuit, 'wild'>) => {
    setPendingWildCard(null);
    setUnoDiscard(card);
    setActiveSuit(chosenSuit);
    const remaining = unoHand.filter((c) => c.id !== card.id);
    setUnoHand(remaining);
    sounds.playCardFlip();

    if (remaining.length === 0) {
      concludeGame(true, 'UNO! You emptied your card hand!');
      return;
    }

    const isSkip = card.value === '⊘' || card.value === '⇄';
    const isDraw = card.value.includes('+2');
    setStatusCue(`Played ${card.label}${card.isWild ? ` → Color set to ${UNO_SUIT_STYLE[chosenSuit].name}` : ''}`);
    triggerRivalUnoTurn(chosenSuit, card.value, isSkip, isDraw ? 2 : 0);
  };

  const playUnoCard = (card: UnoCard) => {
    if (unoTurnLock || !isUnoCardPlayable(card)) return;
    if (card.isWild) {
      sounds.playClick();
      setPendingWildCard(card);
      return;
    }
    commitUnoPlay(card, card.suit as Exclude<UnoSuit, 'wild'>);
  };

  const drawUnoCard = () => {
    if (unoTurnLock || pendingWildCard) return;
    sounds.playCardFlip();
    const drawn = makeCard(unoHand.length + 1);
    setUnoHand((prev) => [...prev, drawn]);
    setStatusCue(`Drew ${drawn.label} from deck.`);
    triggerRivalUnoTurn(activeSuit, unoDiscard.value, false, 0);
  };

  // --- 3. BLUFF BAR ---
  const showCardFlipReveal = (
    actualRank: string,
    verdict: string,
    isHonest: boolean,
    afterReveal: () => void
  ) => {
    setBluffPhase('revealing');
    setRevealedBluffCard({ rank: actualRank, flipped: false, verdict, isHonest });
    setTimeout(() => {
      sounds.playCardFlip();
      setRevealedBluffCard({ rank: actualRank, flipped: true, verdict, isHonest });
    }, 120);
    setTimeout(() => {
      setRevealedBluffCard(null);
      afterReveal();
    }, 1350);
  };

  const playBluffCard = (card: string, idx: number) => {
    if (bluffPhase !== 'your_play') return;
    sounds.playCardFlip();
    const remaining = playerBluffHand.filter((_, i) => i !== idx);
    setPlayerBluffHand(remaining);
    setTablePileCount((c) => c + 1);
    setStatusCue(`Laid face-down card claiming "${targetRank}"...`);

    const rivalCallsLiar = Math.random() > 0.52;
    if (rivalCallsLiar) {
      const honest = card === targetRank;
      showCardFlipReveal(
        card,
        honest ? `HONEST ${card}! Rival loses a heart!` : `BLUFF CAUGHT (${card})! You lose a heart!`,
        honest,
        () => {
          if (honest) {
            const nextRival = bluffLives.rival - 1;
            setBluffLives((b) => ({ ...b, rival: nextRival }));
            if (nextRival <= 0) {
              concludeGame(true, `Rival challenged your honest ${card}!`);
              return;
            }
          } else {
            const nextYou = bluffLives.you - 1;
            setBluffLives((b) => ({ ...b, you: nextYou }));
            if (nextYou <= 0) {
              concludeGame(false, `Caught bluffing with a ${card}!`);
              return;
            }
          }
          if (remaining.length === 0) {
            concludeGame(true, 'Cleared your entire hand cleanly!');
            return;
          }
          setRivalClaimTruth(Math.random() > 0.45);
          setBluffPhase('call_rival');
          setStatusCue(`Rival laid a card face-down claiming "${targetRank}". Trust or Flip?`);
        }
      );
      return;
    }

    if (remaining.length === 0) {
      concludeGame(true, 'Cleared your entire Bluff Bar hand!');
      return;
    }

    setTimeout(() => {
      setTablePileCount((c) => c + 1);
      setRivalClaimTruth(Math.random() > 0.45);
      setBluffPhase('call_rival');
      setStatusCue(`Rival trusted yours & dropped a card claiming "${targetRank}".`);
    }, 380);
  };

  const resolveRivalBluff = (callLiar: boolean) => {
    if (bluffPhase !== 'call_rival') return;
    sounds.playClick();
    if (!callLiar) {
      const ranks: Array<'King' | 'Queen' | 'Ace'> = ['King', 'Queen', 'Ace'];
      const nextRank = ranks[Math.floor(Math.random() * ranks.length)];
      setTargetRank(nextRank);
      setBluffPhase('your_play');
      setStatusCue(`New target rank: ${nextRank}. Play a card face-down!`);
      return;
    }

    const otherRanks = (['King', 'Queen', 'Ace'] as const).filter((r) => r !== targetRank);
    const revealedRank = rivalClaimTruth
      ? targetRank
      : otherRanks[Math.floor(Math.random() * otherRanks.length)];

    showCardFlipReveal(
      revealedRank,
      rivalClaimTruth ? `REAL ${targetRank}! Wrong accusation (-1 ❤️)` : `LIAR CAUGHT (${revealedRank})! Rival -1 ❤️`,
      rivalClaimTruth,
      () => {
        if (!rivalClaimTruth) {
          const nextRival = bluffLives.rival - 1;
          setBluffLives((b) => ({ ...b, rival: nextRival }));
          if (nextRival <= 0) {
            concludeGame(true, 'Exposed Rival bluffing cleanly!');
            return;
          }
        } else {
          const nextYou = bluffLives.you - 1;
          setBluffLives((b) => ({ ...b, you: nextYou }));
          if (nextYou <= 0) {
            concludeGame(false, 'Called Liar on an honest play!');
            return;
          }
        }
        const ranks: Array<'King' | 'Queen' | 'Ace'> = ['King', 'Queen', 'Ace'];
        const nextRank = ranks[Math.floor(Math.random() * ranks.length)];
        setTargetRank(nextRank);
        setBluffPhase('your_play');
        setStatusCue(`Target switched to ${nextRank}. Your turn!`);
      }
    );
  };

  // --- 4. COUP / MAFIA ---
  const triggerRivalCoupTurn = (stateSnapshot: typeof coupState) => {
    if (stateSnapshot.rivalCoins >= 4) {
      const nextYou = stateSnapshot.youHearts - 1;
      setCoupState({ ...stateSnapshot, rivalCoins: stateSnapshot.rivalCoins - 4, youHearts: nextYou });
      setStatusCue('Rival spent 4 🪙 on Pro-VC Expel! You lost 1 influence card.');
      if (nextYou <= 0) concludeGame(false, 'Rival exiled both of your influence cards.');
      return;
    }

    const role = Math.random() > 0.5 ? 'Dean' : 'Hacker';
    const isTruth = Math.random() > 0.45;
    setCoupState({
      ...stateSnapshot,
      rivalPendingClaim: {
        claimedRole: role,
        isTruth,
        effectText: role === 'Dean' ? 'Tax (+3 🪙)' : 'Steal (2 🪙)',
      },
    });
    setStatusCue(`Rival slides ${role} forward (${role === 'Dean' ? '+3 🪙' : 'Steal 2 🪙'}). Challenge or Allow?`);
  };

  const takeCoupAction = (action: 'income' | 'dean_tax' | 'hacker_steal' | 'expel') => {
    sounds.playClick();
    if (action === 'expel') {
      if (coupState.youCoins < 4) return;
      const nextRival = coupState.rivalHearts - 1;
      const nextState = { ...coupState, youCoins: coupState.youCoins - 4, rivalHearts: nextRival };
      setCoupState(nextState);
      setStatusCue('Pro-VC Expel landed — Rival lost 1 influence card!');
      if (nextRival <= 0) {
        concludeGame(true, "Eliminated Rival's final influence card!");
        return;
      }
      triggerRivalCoupTurn(nextState);
      return;
    }

    if (action === 'income') {
      const nextState = { ...coupState, youCoins: coupState.youCoins + 1 };
      setCoupState(nextState);
      triggerRivalCoupTurn(nextState);
      return;
    }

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
        setStatusCue(`Proven ${claimed}! Rival lost an influence card!`);
        if (nextRival <= 0) {
          concludeGame(true, `Rival challenged your genuine ${claimed} and fell!`);
          return;
        }
        triggerRivalCoupTurn(nextState);
      } else {
        const nextYou = coupState.youHearts - 1;
        const nextState = { ...coupState, youHearts: nextYou };
        setCoupState(nextState);
        setStatusCue(`Rival caught your ${claimed} bluff! Lost 1 card.`);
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
      setStatusCue(`Allowed Rival's ${pending.claimedRole} (+${gained} 🪙). Your turn!`);
      return;
    }

    if (!pending.isTruth) {
      const nextRival = coupState.rivalHearts - 1;
      setCoupState({ ...coupState, rivalHearts: nextRival, rivalPendingClaim: null });
      setStatusCue(`BUSTED! Rival didn't hold ${pending.claimedRole} and lost 1 card!`);
      if (nextRival <= 0) concludeGame(true, "Exposed Rival's final bluff!");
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
      setStatusCue(`Wrong call — Rival really held ${pending.claimedRole}! Lost 1 card.`);
      if (nextYou <= 0) concludeGame(false, `Wrongly challenged Rival's ${pending.claimedRole}.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border-[3px] border-black rounded-2xl w-full max-w-2xl overflow-hidden shadow-[10px_10px_0_#000] flex flex-col max-h-[92vh] text-black">
        {/* Header */}
        <div className="px-4 py-3 border-b-[3px] border-black flex items-center justify-between bg-[#ffd400]">
          <div className="font-display font-black text-black text-xl sm:text-2xl uppercase flex items-center gap-2">
            <span>{tableName}</span>
            {roomCode && (
              <span className="text-[10px] font-mono-code text-[#9eff00] font-black px-2 py-0.5 rounded bg-black tracking-normal">
                ROOM {roomCode}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close tabletop game"
            className="p-1.5 rounded-lg text-black bg-white hover:bg-[#ff66a3] border-2 border-black shadow-[2px_2px_0_#000] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 bg-[#fcfbf6]">
          {gameState === 'lobby' && (
            <div className="space-y-4 max-w-md mx-auto py-3">
              <div className="p-4 bg-white border-[3px] border-black shadow-[4px_4px_0_#000] rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-code font-black text-black">TABLE MODE</span>
                  <div className="flex items-center gap-1 bg-[#f4f4f0] p-1 rounded-lg border-2 border-black text-xs">
                    <button
                      onClick={() => setIsStakesMode(false)}
                      className={`px-3 py-1 rounded font-black transition-all cursor-pointer ${
                        !isStakesMode ? 'bg-black text-white' : 'text-black'
                      }`}
                    >
                      Chill (Free)
                    </button>
                    <button
                      onClick={() => setIsStakesMode(true)}
                      className={`px-3 py-1 rounded font-black transition-all cursor-pointer ${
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
                {isStakesMode ? `Deal & Lock (${stakeAmount} 🪙)` : 'Take a Seat & Deal'}
              </button>
            </div>
          )}

          {gameState === 'playing' && (
            <div className="space-y-3">
              {/* 1. REAL-TIME 3D QUICK DICE DUEL */}
              {tableName.includes('Dice') && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-white border-2 border-black rounded-xl px-3 py-2 text-xs font-mono-code font-black">
                    <span className="bg-[#9eff00] px-2.5 py-0.5 rounded border border-black">YOU: {diceScores.you}</span>
                    <div className="flex items-center gap-1.5">
                      <span>ROUND {diceRound} / 3</span>
                      {[1, 2, 3].map((r) => (
                        <span
                          key={r}
                          className={`w-2.5 h-2.5 rounded-full border border-black ${
                            r < diceRound ? 'bg-[#4ade80]' : r === diceRound ? 'bg-[#ffd400]' : 'bg-[#f4f4f0]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="bg-[#ff66a3] px-2.5 py-0.5 rounded border border-black">RIVAL: {diceScores.rival}</span>
                  </div>

                  <DiceDuel3DStage
                    myDice={myDice}
                    rivalDice={rivalDice}
                    isRolling={isRolling}
                    onTrayClick={rollDiceDuel}
                  />

                  <button
                    onClick={rollDiceDuel}
                    disabled={isRolling}
                    className="unisec-neo-window-btn w-full justify-center !mt-0 disabled:opacity-60"
                  >
                    <Dices className="w-4 h-4" />
                    <span>{isRolling ? 'Rolling 3D Dice...' : `Throw 3D Dice — Round ${diceRound}`}</span>
                  </button>
                </div>
              )}

              {/* 2. REALISTIC CAMPUS UNO (CARD TABLE + FANNED HAND + WILD WHEEL) */}
              {tableName.includes('UNO') && (
                <div className="space-y-3">
                  <div className="rounded-2xl border-[4px] border-[#3b2314] ring-2 ring-black unisec-felt-sky p-4 sm:p-5 space-y-4 relative overflow-hidden">
                    {/* Rival Seat (Top Card Back Fan) */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-black/75 border border-white/30 text-white text-[10px] font-mono-code font-black">
                          RIVAL HAND
                        </span>
                        {peerCardCount === 1 && (
                          <span className="px-2 py-0.5 rounded bg-[#ef4444] text-white border border-black text-[10px] font-black animate-pulse">
                            UNO!
                          </span>
                        )}
                      </div>
                      <div className="flex items-center pl-2">
                        {Array.from({ length: Math.min(7, peerCardCount) }).map((_, i) => (
                          <UnoCardBack
                            key={i}
                            size="sm"
                            style={{
                              marginLeft: i === 0 ? 0 : -14,
                              transform: `rotate(${(i - (Math.min(7, peerCardCount) - 1) / 2) * 5}deg)`,
                            }}
                          />
                        ))}
                        {peerCardCount > 7 && (
                          <span className="ml-2 text-xs font-mono-code font-black text-white">+{peerCardCount - 7}</span>
                        )}
                      </div>
                    </div>

                    {/* Center 3D Felt Play Zone: Draw Deck + Active Discard */}
                    <div className="unisec-table-perspective py-2">
                      <div className="unisec-table-tilted flex items-center justify-center gap-8 sm:gap-12">
                        {/* Stacked Draw Deck */}
                        <div className="flex flex-col items-center gap-1.5">
                          <div className="relative">
                            <div className="absolute top-1.5 left-1.5 w-24 h-36 rounded-2xl bg-slate-800 border-2 border-black" />
                            <div className="absolute top-0.5 left-0.5 w-24 h-36 rounded-2xl bg-slate-700 border-2 border-black" />
                            <UnoCardBack size="lg" onClick={drawUnoCard} label="DRAW" className="relative z-10" />
                          </div>
                          <span className="text-[10px] font-mono-code font-black text-white bg-black/60 px-2 py-0.5 rounded">
                            Click Deck to Draw
                          </span>
                        </div>

                        {/* Active Discard Card + Suit Glow Ring */}
                        <div className="flex flex-col items-center gap-1.5 relative">
                          <div className={`rounded-2xl ${UNO_SUIT_STYLE[activeSuit].ringBg} transition-all`}>
                            <UnoCardVisual card={unoDiscard} size="lg" />
                          </div>
                          <span
                            className={`text-[10px] font-mono-code font-black px-2.5 py-0.5 rounded-full border-2 border-black ${UNO_SUIT_STYLE[activeSuit].badge}`}
                          >
                            ACTIVE: {UNO_SUIT_STYLE[activeSuit].name.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Wild Color Picker Wheel Popover */}
                    {pendingWildCard && (
                      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm z-30 flex items-center justify-center p-4">
                        <div className="bg-white border-[3px] border-black rounded-2xl p-4 shadow-[6px_6px_0_#000] text-center space-y-3 max-w-xs w-full">
                          <div className="font-anime font-black text-sm text-black">
                            Choose Next Wild Color
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            {(['red', 'blue', 'green', 'amber'] as const).map((suit) => (
                              <button
                                key={suit}
                                type="button"
                                onClick={() => commitUnoPlay(pendingWildCard, suit)}
                                className={`py-3 rounded-xl border-2 border-black shadow-[2px_2px_0_#000] font-anime font-black text-xs uppercase cursor-pointer hover:scale-105 transition-transform ${UNO_SUIT_STYLE[suit].badge}`}
                              >
                                {UNO_SUIT_STYLE[suit].name}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Your Fanned Interactive UNO Hand */}
                  <div className="pt-2 pb-1">
                    <div className="flex items-center justify-between text-xs font-mono-code font-black mb-2 px-1">
                      <span>YOUR HAND ({unoHand.length} CARDS)</span>
                      <span className="text-slate-600">{unoTurnLock ? 'Rival playing...' : 'Click glowing card to drop'}</span>
                    </div>
                    <div className="flex items-end justify-center flex-wrap gap-y-2 pt-3 pb-2 px-2">
                      {unoHand.map((card, idx) => {
                        const mid = (unoHand.length - 1) / 2;
                        const angle = (idx - mid) * 3.5;
                        const drop = Math.abs(idx - mid) * 2;
                        return (
                          <UnoCardVisual
                            key={card.id}
                            card={card}
                            playable={isUnoCardPlayable(card)}
                            disabled={unoTurnLock || !isUnoCardPlayable(card)}
                            onClick={() => playUnoCard(card)}
                            style={{
                              marginLeft: idx === 0 ? 0 : -18,
                              transform: `rotate(${angle}deg) translateY(${drop}px)`,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. REALISTIC BLUFF BAR (POKER CARDS + 3D FLIP REVEAL) */}
              {tableName.includes('Bluff') && (
                <div className="space-y-3">
                  <div className="rounded-2xl border-[4px] border-[#3b2314] ring-2 ring-black unisec-felt-crimson p-4 sm:p-5 space-y-4">
                    {/* Rival Row */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 bg-black/75 border border-white/25 px-2.5 py-1 rounded-lg text-white text-xs font-mono-code font-black">
                        <span>RIVAL</span>
                        <span>{'❤️'.repeat(Math.max(0, bluffLives.rival))}</span>
                      </div>
                      <div className="flex items-center">
                        {[0, 1, 2].map((i) => (
                          <PokerCardBack
                            key={i}
                            size="sm"
                            className={i === 0 ? '' : '-ml-3'}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 bg-[#ffd400] border-2 border-black px-2.5 py-1 rounded-lg text-black text-xs font-mono-code font-black shadow-[2px_2px_0_#000]">
                        <span>YOU</span>
                        <span>{'❤️'.repeat(Math.max(0, bluffLives.you))}</span>
                      </div>
                    </div>

                    {/* Center Target Plaque & 3D Flip Reveal */}
                    <div className="py-2 flex flex-col items-center justify-center gap-3">
                      <div className="px-4 py-1 rounded-full bg-[#ffd400] border-2 border-black shadow-[3px_3px_0_#000] text-xs font-mono-code font-black text-black">
                        TABLE TARGET: {RANK_META[targetRank]?.suit} {targetRank.toUpperCase()}
                      </div>

                      {revealedBluffCard ? (
                        <div className="flex flex-col items-center gap-2">
                          <div className="unisec-table-perspective">
                            <div
                              className={`relative w-24 h-36 unisec-card-3d-flip ${
                                revealedBluffCard.flipped ? 'is-flipped' : ''
                              }`}
                            >
                              <div className="absolute inset-0 unisec-card-face">
                                <PokerCardBack size="lg" />
                              </div>
                              <div className="absolute inset-0 unisec-card-face unisec-card-face-back">
                                <PokerCardVisual rank={revealedBluffCard.rank} size="lg" />
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-lg border-2 border-black text-xs font-anime font-black shadow-[2px_2px_0_#000] ${
                              revealedBluffCard.isHonest ? 'bg-[#9eff00] text-black' : 'bg-[#ff66a3] text-black'
                            }`}
                          >
                            {revealedBluffCard.verdict}
                          </span>
                        </div>
                      ) : bluffPhase === 'call_rival' ? (
                        <div className="flex flex-col items-center gap-3">
                          <div className="relative">
                            <PokerCardBack size="lg" className="animate-pulse" />
                            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-black text-[#ffd400] text-[10px] font-mono-code font-black whitespace-nowrap border border-[#ffd400]">
                              Claim: &ldquo;{targetRank}&rdquo;
                            </span>
                          </div>
                          <div className="flex gap-2.5 pt-2">
                            <button
                              type="button"
                              onClick={() => resolveRivalBluff(false)}
                              className="px-4 py-2 rounded-xl bg-white hover:bg-[#9eff00] border-2 border-black shadow-[3px_3px_0_#000] font-anime font-black text-xs cursor-pointer"
                            >
                              Trust Play
                            </button>
                            <button
                              type="button"
                              onClick={() => resolveRivalBluff(true)}
                              className="px-4 py-2 rounded-xl bg-[#ff66a3] hover:bg-[#ffd400] border-2 border-black shadow-[3px_3px_0_#000] font-anime font-black text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              Flip &amp; Call LIAR!
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="relative flex flex-col items-center gap-1">
                          {tablePileCount > 0 ? (
                            <PokerCardBack size="md" className="opacity-90" />
                          ) : (
                            <div className="w-[76px] h-[112px] rounded-xl border-2 border-dashed border-white/40 flex items-center justify-center text-[10px] font-mono-code text-white/70 font-bold text-center px-1">
                              Drop Zone
                            </div>
                          )}
                          <span className="text-[10px] font-mono-code font-bold text-white/85">
                            {tablePileCount} cards face-down in pot
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Your Playing Card Hand */}
                  {bluffPhase === 'your_play' && (
                    <div className="pt-1">
                      <div className="text-xs font-mono-code font-black text-center mb-2">
                        TAP ANY CARD TO PLAY FACE-DOWN AS &ldquo;{targetRank.toUpperCase()}&rdquo;
                      </div>
                      <div className="flex items-end justify-center gap-2 pt-2 pb-1">
                        {playerBluffHand.map((rank, idx) => (
                          <PokerCardVisual
                            key={`${rank}-${idx}`}
                            rank={rank}
                            highlighted={rank === targetRank}
                            onClick={() => playBluffCard(rank, idx)}
                            style={{ transform: `rotate(${(idx - (playerBluffHand.length - 1) / 2) * 3}deg)` }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. REALISTIC COUP / MAFIA (CHARACTER INFLUENCE CARDS + GOLD CHIPS) */}
              {tableName.includes('Coup') && (
                <div className="space-y-3">
                  <div className="rounded-2xl border-[4px] border-[#3b2314] ring-2 ring-black unisec-felt-royal p-4 sm:p-5 space-y-4">
                    {/* Rival Influence Cards + Coins */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CoupInfluenceCard faceDown={true} eliminated={coupState.rivalHearts < 1} label="RIVAL 1" />
                        <CoupInfluenceCard faceDown={true} eliminated={coupState.rivalHearts < 2} label="RIVAL 2" />
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-black/75 border-2 border-[#ffd400] text-[#ffd400] font-mono-code font-black text-xs text-right">
                        <div>RIVAL POT</div>
                        <div className="text-base">🪙 {coupState.rivalCoins}</div>
                      </div>
                    </div>

                    {/* Center Table Arena / Challenge Zone */}
                    <div className="py-2 flex items-center justify-center">
                      {coupState.rivalPendingClaim ? (
                        <div className="p-3.5 rounded-2xl bg-white border-[3px] border-black shadow-[4px_4px_0_#000] flex flex-col sm:flex-row items-center gap-3 w-full justify-between">
                          <div className="flex items-center gap-3">
                            <CoupInfluenceCard role={coupState.rivalPendingClaim.claimedRole} />
                            <div>
                              <div className="font-anime font-black text-xs text-black uppercase">
                                Rival Claims {coupState.rivalPendingClaim.claimedRole}
                              </div>
                              <div className="text-[11px] font-mono-code font-bold text-slate-700">
                                {coupState.rivalPendingClaim.effectText}
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => resolveRivalCoupClaim(false)}
                              className="px-3 py-2 rounded-xl bg-[#f4f4f0] hover:bg-[#9eff00] border-2 border-black shadow-[2px_2px_0_#000] text-xs font-black cursor-pointer"
                            >
                              Allow
                            </button>
                            <button
                              type="button"
                              onClick={() => resolveRivalCoupClaim(true)}
                              className="px-3 py-2 rounded-xl bg-[#ff66a3] hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-xs font-black cursor-pointer"
                            >
                              Challenge!
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="px-4 py-1.5 rounded-full bg-black/70 border border-[#ffd400] text-[#ffd400] text-[11px] font-mono-code font-black">
                          Your Coins: 🪙 {coupState.youCoins} • Pick an Action Card Below
                        </div>
                      )}
                    </div>

                    {/* Your Physical Influence Cards */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="px-3 py-2 rounded-xl bg-[#ffd400] border-2 border-black text-black font-mono-code font-black text-xs shadow-[2px_2px_0_#000]">
                        <div>YOUR VAULT</div>
                        <div className="text-base flex items-center gap-1.5">
                          <span>🪙 {coupState.youCoins}</span>
                          <span>•</span>
                          <span className="flex items-center gap-0.5">
                            <Heart className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />
                            {coupState.youHearts}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <CoupInfluenceCard role={coupState.youSecretRole} eliminated={coupState.youHearts < 1} />
                        <CoupInfluenceCard faceDown={true} eliminated={coupState.youHearts < 2} label="RESERVE" />
                      </div>
                    </div>
                  </div>

                  {/* Visual Action Plaques */}
                  {!coupState.rivalPendingClaim && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        onClick={() => takeCoupAction('income')}
                        className="p-2.5 rounded-xl bg-white hover:bg-[#9eff00] border-2 border-black shadow-[2px_2px_0_#000] text-center cursor-pointer"
                      >
                        <Coins className="w-4 h-4 mx-auto mb-0.5" />
                        <div className="text-xs font-anime font-black">Income</div>
                        <div className="text-[10px] font-mono-code font-bold">+1 🪙 Safe</div>
                      </button>
                      <button
                        onClick={() => takeCoupAction('dean_tax')}
                        className="p-2.5 rounded-xl bg-[#fef08a] hover:bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] text-center cursor-pointer"
                      >
                        <Landmark className="w-4 h-4 mx-auto mb-0.5" />
                        <div className="text-xs font-anime font-black">Dean Tax</div>
                        <div className="text-[10px] font-mono-code font-bold">+3 🪙 Claim</div>
                      </button>
                      <button
                        onClick={() => takeCoupAction('hacker_steal')}
                        className="p-2.5 rounded-xl bg-[#bae6fd] hover:bg-[#1ac2ff] border-2 border-black shadow-[2px_2px_0_#000] text-center cursor-pointer"
                      >
                        <Skull className="w-4 h-4 mx-auto mb-0.5" />
                        <div className="text-xs font-anime font-black">Hacker</div>
                        <div className="text-[10px] font-mono-code font-bold">Steal 2 🪙</div>
                      </button>
                      <button
                        onClick={() => takeCoupAction('expel')}
                        disabled={coupState.youCoins < 4}
                        className="p-2.5 rounded-xl bg-[#ff66a3] hover:bg-rose-400 disabled:opacity-40 border-2 border-black shadow-[2px_2px_0_#000] text-center cursor-pointer"
                      >
                        <Shield className="w-4 h-4 mx-auto mb-0.5" />
                        <div className="text-xs font-anime font-black">Expel</div>
                        <div className="text-[10px] font-mono-code font-bold">-4 🪙 → -1 ♥</div>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Crisp 1-Line Live Table Cue (replaces reading scrolling log walls) */}
              <div className="px-3 py-2 bg-white border-2 border-black rounded-xl text-xs font-mono-code font-bold text-black flex items-center justify-between gap-2">
                <span className="truncate">{statusCue}</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#f4f4f0] border border-black shrink-0">
                  LIVE TABLE
                </span>
              </div>
            </div>
          )}

          {gameState === 'ended' && (
            <div className="space-y-4 text-center py-4 animate-fade-in max-w-md mx-auto">
              <div
                className={`p-5 border-[3px] border-black shadow-[6px_6px_0_#000] rounded-2xl space-y-2 ${
                  didWin ? 'bg-[#9eff00]' : 'bg-[#ffe4e6]'
                }`}
              >
                {didWin ? <Trophy className="w-9 h-9 text-black mx-auto" /> : <Sparkles className="w-9 h-9 text-black mx-auto" />}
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
                  Deal Again
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 bg-white hover:bg-[#ffd400] border-2 border-black text-xs font-black text-black rounded-xl cursor-pointer"
                >
                  Leave Table
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
