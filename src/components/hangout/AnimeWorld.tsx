import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  Gamepad2,
  Coins,
  Share2,
  ShieldCheck,
  Volume2,
  VolumeX,
  Check,
  Trophy,
  Palette,
  Disc,
  FastForward,
  Spade,
  Layers,
  Crown,
  Dices,
  Plus,
  Users,
  DoorOpen,
  Globe,
  Lock,
  RefreshCw,
  LogIn,
  X,
} from 'lucide-react';
import { useUni } from '../../context/UniContext';
import { DepartmentWars } from '../economy/DepartmentWars';
import { TrustScoreCard } from '../economy/TrustScoreCard';
import { NeoWindowCard, NeoWindowAccent } from '../common/NeoWindowCard';
import { sounds } from '../../lib/soundEffects';
import {
  createHangoutRoom,
  fetchHangoutRooms,
  HangoutRoom,
  joinHangoutRoom,
  leaveHangoutRoom,
  RoomPeerPresence,
  subscribeToRoomPresence,
} from '../../lib/hangoutRooms';

const AnimeWorldCanvas = lazy(() =>
  import('./AnimeWorldCanvas').then((m) => ({ default: m.AnimeWorldCanvas }))
);
const PlayableGameModal = lazy(() =>
  import('./PlayableGameModal').then((m) => ({ default: m.PlayableGameModal }))
);

const RADIO_STATIONS = [
  { freq: '98.4 FM', name: 'Canteen Lo-Fi Chill', desc: 'Chai, Rain & End-Sem Prep' },
  { freq: '104.2 FM', name: 'Library 4th Floor Synth', desc: 'Deep Focus & Assembly Coding' },
  { freq: '88.1 FM', name: 'Campus Radio Gossip', desc: 'Hostel Chatter & Lab Record Tales' },
];

export const AnimeWorld: React.FC = () => {
  const { currentUser, cosmetics, buyAndEquipCosmetic } = useUni();
  const [subView, setSubView] = useState<'3d' | 'wars' | 'trust' | 'wardrobe'>('3d');

  // Room & Multi-Peer State
  const [rooms, setRooms] = useState<HangoutRoom[]>([]);
  const [roomCode, setRoomCode] = useState('UNIS-7X');
  const [roomName, setRoomName] = useState('Main Rooftop Commons');
  const [roomPeers, setRoomPeers] = useState<RoomPeerPresence[]>([]);
  const [showActiveRooms, setShowActiveRooms] = useState(false);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [isRefreshingRooms, setIsRefreshingRooms] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [roomNotice, setRoomNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  // Create Room Form State
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomGame, setNewRoomGame] = useState('All Tables');
  const [newRoomVisibility, setNewRoomVisibility] = useState<'public' | 'private'>('public');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  // Radio State
  const [isRadioPlaying, setIsRadioPlaying] = useState(true);
  const [currentStationIndex, setCurrentStationIndex] = useState(0);

  // Active Game Modal
  const [activeTable, setActiveTable] = useState<string | null>(null);

  const presenceHandleRef = useRef<{
    updatePosition: (next: Partial<RoomPeerPresence>) => void;
    disconnect: () => void;
  } | null>(null);

  const refreshRoomsList = async () => {
    setIsRefreshingRooms(true);
    const list = await fetchHangoutRooms();
    setRooms(list);
    setIsRefreshingRooms(false);
  };

  useEffect(() => {
    refreshRoomsList();
  }, []);

  // Subscribe to Realtime presence for active roomCode
  useEffect(() => {
    presenceHandleRef.current?.disconnect();
    const handle = subscribeToRoomPresence(
      roomCode,
      {
        alias: currentUser.alias,
        avatarColor: currentUser.avatar_color || '#38bdf8',
        jacketColor: currentUser.equipped_jacket || '#1e293b',
        hairColor: currentUser.equipped_hair || '#ff66a3',
        x: 0,
        z: 0.6,
        activeTable: activeTable || undefined,
      },
      setRoomPeers
    );
    presenceHandleRef.current = handle;

    return () => {
      handle.disconnect();
      presenceHandleRef.current = null;
    };
  }, [roomCode, currentUser.alias, currentUser.avatar_color, currentUser.equipped_jacket, currentUser.equipped_hair]);

  const copyRoomCode = () => {
    sounds.playClick();
    navigator.clipboard?.writeText(roomCode);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playClick();
    setIsCreatingRoom(true);
    setRoomNotice(null);

    const { room, rooms: nextRooms } = await createHangoutRoom({
      name: newRoomName,
      hostAlias: currentUser.alias,
      hostDept: currentUser.dept,
      focusGame: newRoomGame,
      visibility: newRoomVisibility,
    });

    setRooms(nextRooms);
    setRoomCode(room.code);
    setRoomName(room.name);
    setNewRoomName('');
    setShowCreateRoom(false);
    setShowActiveRooms(true);
    setIsCreatingRoom(false);
    setRoomNotice({
      type: 'ok',
      text: `Created room "${room.name}" (Code: ${room.code}) — Share code for peers to join!`,
    });

    if (room.focusGame !== 'All Tables') {
      setActiveTable(room.focusGame);
    }
  };

  const handleJoinRoom = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    sounds.playClick();
    setRoomNotice(null);

    const prevCode = roomCode;
    const res = await joinHangoutRoom({ code: clean, memberAlias: currentUser.alias });
    if (!res.success || !res.room) {
      setRoomNotice({ type: 'err', text: res.error || `Could not join room "${clean}".` });
      return;
    }

    if (prevCode !== res.room.code) {
      leaveHangoutRoom(prevCode, currentUser.alias).catch(() => {});
    }

    setRooms(res.rooms);
    setRoomCode(res.room.code);
    setRoomName(res.room.name);
    setJoinCodeInput('');
    setRoomNotice({
      type: 'ok',
      text: `Joined "${res.room.name}" (${res.room.code}) hosted by @${res.room.hostAlias}!`,
    });
  };

  const nextStation = () => {
    sounds.playClick();
    setCurrentStationIndex((prev) => (prev + 1) % RADIO_STATIONS.length);
  };

  const currentStation = RADIO_STATIONS[currentStationIndex];
  const publicRoomsCount = rooms.filter((r) => r.visibility === 'public' || r.code === roomCode).length;

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-4">
      {/* Sub-view Navigation + Rooms Controls Bar */}
      <div className="flex flex-wrap items-center justify-between specular-card p-2 rounded-2xl gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('3d');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all cursor-pointer ${
              subView === '3d'
                ? 'bg-[#9eff00] text-black border-black shadow-[2px_2px_0_#000]'
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span>2.5D Rooftop</span>
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('wardrobe');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all cursor-pointer ${
              subView === 'wardrobe'
                ? 'bg-[#ff66a3] text-black border-black shadow-[2px_2px_0_#000]'
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Cosmetics Shop</span>
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('wars');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all cursor-pointer ${
              subView === 'wars'
                ? 'bg-[#ffd400] text-black border-black shadow-[2px_2px_0_#000]'
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>Department Wars</span>
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setSubView('trust');
            }}
            className={`px-3 py-1.5 rounded-xl font-anime font-black text-xs flex items-center gap-1.5 border-2 transition-all cursor-pointer ${
              subView === 'trust'
                ? 'bg-[#4ade80] text-black border-black shadow-[2px_2px_0_#000]'
                : 'text-slate-700 border-transparent hover:text-black hover:bg-[#f4f4f0]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Trust Engine</span>
          </button>
        </div>

        {/* Active Rooms Toggle + Create Room + Share Code */}
        {subView === '3d' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                const next = !showActiveRooms;
                setShowActiveRooms(next);
                if (next) refreshRoomsList();
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 border-2 border-black rounded-xl text-xs font-mono-code font-black transition-all cursor-pointer ${
                showActiveRooms
                  ? 'bg-[#1ac2ff] text-black shadow-[2px_2px_0_#000]'
                  : 'bg-white hover:bg-[#e0f2fe] text-black'
              }`}
              title="Toggle separated list of live active rooms"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Active Rooms ({publicRoomsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowCreateRoom((v) => !v);
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 border-2 border-black rounded-xl text-xs font-anime font-black transition-all cursor-pointer ${
                showCreateRoom
                  ? 'bg-[#ff66a3] text-black shadow-[2px_2px_0_#000]'
                  : 'bg-[#ffd400] hover:bg-[#9eff00] text-black shadow-[2px_2px_0_#000]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Room</span>
            </button>

            <button
              type="button"
              onClick={copyRoomCode}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#f4f4f0] hover:bg-[#ffd400] border-2 border-black rounded-xl text-xs font-mono-code font-bold text-black transition-colors cursor-pointer"
              title="Click to copy Room Code for peers"
            >
              <span className="font-black text-black">{roomCode}</span>
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>

      {subView === '3d' && (
        <>
          {roomNotice && (
            <div
              className={`px-4 py-2.5 rounded-xl border-2 border-black shadow-[3px_3px_0_#000] text-xs font-mono-code font-black flex items-center justify-between gap-2 ${
                roomNotice.type === 'ok' ? 'bg-[#9eff00] text-black' : 'bg-[#ffe4e6] text-black'
              }`}
            >
              <span>{roomNotice.text}</span>
              <button type="button" onClick={() => setRoomNotice(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Create Room Drawer */}
          {showCreateRoom && (
            <NeoWindowCard windowTitle="CREATE HANGOUT ROOM" windowTag={`HOST: @${currentUser.alias}`} accent="yellow">
              <form onSubmit={handleCreateRoom} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5">
                  <label className="block text-[10px] font-mono-code font-black text-black mb-1">
                    Room Title
                  </label>
                  <input
                    type="text"
                    required
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="e.g. Hostel Block B UNO Table"
                    className="w-full px-3 py-2 rounded-xl bg-white border-2 border-black text-xs font-bold text-black focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-mono-code font-black text-black mb-1">
                    Table Focus
                  </label>
                  <select
                    value={newRoomGame}
                    onChange={(e) => setNewRoomGame(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border-2 border-black text-xs font-bold text-black"
                  >
                    <option value="All Tables">All Tables</option>
                    <option value="Campus UNO">Campus UNO</option>
                    <option value="Bluff Bar">Bluff Bar</option>
                    <option value="Coup / Mafia">Coup / Mafia</option>
                    <option value="Quick Dice Duel">Quick Dice Duel</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-mono-code font-black text-black mb-1">
                    Access
                  </label>
                  <select
                    value={newRoomVisibility}
                    onChange={(e) => setNewRoomVisibility(e.target.value as 'public' | 'private')}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border-2 border-black text-xs font-bold text-black"
                  >
                    <option value="public">Open</option>
                    <option value="private">Code Only</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={isCreatingRoom}
                    className="w-full py-2 px-3 rounded-xl bg-[#4ade80] hover:bg-[#1ac2ff] border-2 border-black shadow-[3px_3px_0_#000] text-black font-anime font-black text-xs cursor-pointer"
                  >
                    {isCreatingRoom ? 'Opening...' : 'Launch →'}
                  </button>
                </div>
              </form>
            </NeoWindowCard>
          )}

          {/* Separated Active Rooms List Panel (Shown cleanly when Toggled ON) */}
          {showActiveRooms && (
            <NeoWindowCard
              windowTitle="ACTIVE HANGOUT ROOMS"
              windowTag={`${rooms.length} ROOMS LIVE`}
              accent="sky"
            >
              <div className="space-y-3">
                {/* Direct Join by Code Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <DoorOpen className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter Room Code to Join (e.g. SEC-742)..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border-2 border-black text-xs font-mono-code font-bold text-black focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!joinCodeInput.trim()}
                    onClick={() => handleJoinRoom(joinCodeInput)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#9eff00] hover:bg-[#ffd400] disabled:opacity-50 border-2 border-black shadow-[2px_2px_0_#000] text-xs font-anime font-black flex items-center gap-1 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Join Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={refreshRoomsList}
                    className="p-1.5 rounded-xl bg-white hover:bg-[#ffd400] border-2 border-black cursor-pointer"
                    title="Refresh active rooms"
                  >
                    <RefreshCw className={`w-4 h-4 ${isRefreshingRooms ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Separated Active Room Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {rooms
                    .filter((r) => r.visibility === 'public' || r.code === roomCode)
                    .map((r) => {
                      const isInside = r.code === roomCode;
                      const VisIcon = r.visibility === 'public' ? Globe : Lock;
                      return (
                        <div
                          key={r.code}
                          className={`p-3 rounded-xl border-2 border-black space-y-2 transition-all ${
                            isInside
                              ? 'bg-[#9eff00] shadow-[4px_4px_0_#000]'
                              : 'bg-white hover:bg-[#fef3c7] shadow-[3px_3px_0_#000]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-black text-white">
                              <VisIcon className="w-2.5 h-2.5" />
                              {r.code}
                            </span>
                            <span className="text-[10px] font-mono-code font-black px-2 py-0.5 rounded bg-[#f4f4f0] border border-black">
                              {r.focusGame}
                            </span>
                          </div>

                          <div>
                            <div className="font-anime font-black text-xs text-black truncate">{r.name}</div>
                            <div className="text-[10px] font-mono-code font-bold text-slate-700">
                              Host @{r.hostAlias} ({r.hostDept}) • {r.members.length}/{r.maxPlayers} peeps
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/15">
                            <span className="text-[10px] font-mono-code font-semibold text-slate-800 truncate">
                              {r.members.slice(0, 3).map((m) => `@${m}`).join(', ')}
                            </span>
                            {isInside ? (
                              <span className="px-2 py-0.5 rounded bg-black text-[#9eff00] text-[10px] font-mono-code font-black shrink-0">
                                ✓ Joined
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleJoinRoom(r.code)}
                                className="px-2.5 py-1 rounded-lg bg-[#ffd400] hover:bg-[#4ade80] border border-black text-[10px] font-anime font-black shrink-0 cursor-pointer"
                              >
                                Join →
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </NeoWindowCard>
          )}

          {/* Retro Lo-Fi Cassette Radio Player Bar */}
          <div className="specular-card rounded-2xl p-3 flex flex-wrap items-center justify-between text-xs gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 p-1.5 bg-[#ffd400] rounded-lg border-2 border-black">
                <Disc className={`w-4 h-4 text-black ${isRadioPlaying ? 'animate-spin' : ''}`} />
                <Disc className={`w-4 h-4 text-black ${isRadioPlaying ? 'animate-spin' : ''}`} />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-black bg-[#9eff00] border border-black px-1.5 rounded font-mono-code font-black">
                    {currentStation.freq}
                  </span>
                  <span className="font-black text-black font-anime">{currentStation.name}</span>
                </div>
                <div className="text-[10px] text-slate-700 font-mono-code font-semibold mt-0.5">{currentStation.desc}</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {isRadioPlaying && (
                <div className="hidden sm:flex items-end gap-[3px] h-4">
                  <div className="w-1 bg-black animate-pulse h-3" />
                  <div className="w-1 bg-[#ff66a3] animate-pulse h-4 delay-75" />
                  <div className="w-1 bg-[#4ade80] animate-pulse h-2 delay-150" />
                  <div className="w-1 bg-[#1ac2ff] animate-pulse h-3.5 delay-100" />
                </div>
              )}

              <button
                onClick={nextStation}
                className="p-1.5 px-2.5 rounded-lg bg-[#f4f4f0] hover:bg-[#ffd400] border-2 border-black text-black flex items-center gap-1 text-[11px] font-mono-code font-bold cursor-pointer"
                title="Next Campus Radio Station"
              >
                <FastForward className="w-3 h-3" />
                <span>Next Station</span>
              </button>

              <button
                onClick={() => {
                  sounds.playClick();
                  setIsRadioPlaying(!isRadioPlaying);
                }}
                className="p-1.5 rounded-lg bg-[#f4f4f0] hover:bg-[#9eff00] border-2 border-black text-black cursor-pointer"
              >
                {isRadioPlaying ? <Volume2 className="w-4 h-4 text-black" /> : <VolumeX className="w-4 h-4 text-rose-600" />}
              </button>
            </div>
          </div>

          {/* Three.js 2.5D Rooftop Scene Canvas */}
          <Suspense
            fallback={
              <div className="h-[380px] rounded-2xl bg-white border-2 border-black flex items-center justify-center text-xs text-black font-mono-code font-bold">
                Loading 3D Rooftop Engine...
              </div>
            }
          >
            <AnimeWorldCanvas
              onSelectTable={(table) => {
                sounds.playClick();
                setActiveTable(table);
              }}
              userAlias={currentUser.alias}
              avatarColor={currentUser.avatar_color}
              jacketColor={currentUser.equipped_jacket}
              hairColor={currentUser.equipped_hair}
              roomCode={roomCode}
              roomName={roomName}
              roomPeers={roomPeers}
              onPlayerMove={(x, z) => presenceHandleRef.current?.updatePosition({ x, z })}
            />
          </Suspense>

          {/* 4 Interactive Arcade Tables */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="font-display font-black text-2xl sm:text-3xl text-black uppercase tracking-wide">
                Rooftop Game Tables
              </div>
              <span className="text-[11px] font-mono-code font-black text-black bg-[#ffd400] border-2 border-black shadow-[2px_2px_0_#000] px-2.5 py-0.5 rounded-full">
                3D Cards &amp; Dice • Chill or Stakes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  {
                    title: 'Bluff Bar',
                    desc: 'Poker cards on velvet felt with live card-flip Liar calls.',
                    players: '2–4P',
                    accent: 'pink' as NeoWindowAccent,
                    icon: Spade,
                  },
                  {
                    title: 'Campus UNO',
                    desc: 'Real fanned UNO deck, draw stack, & 4-color Wild wheel.',
                    players: '2–6P',
                    accent: 'sky' as NeoWindowAccent,
                    icon: Layers,
                  },
                  {
                    title: 'Coup / Mafia',
                    desc: 'Visual Dean, Hacker & Pro-VC role cards + coin vaults.',
                    players: '4–8P',
                    accent: 'yellow' as NeoWindowAccent,
                    icon: Crown,
                  },
                  {
                    title: 'Quick Dice Duel',
                    desc: 'Physics-animated 3D tumbling dice on emerald craps felt.',
                    players: '2–12P',
                    accent: 'lime' as NeoWindowAccent,
                    icon: Dices,
                  },
                ] as const
              ).map((table) => {
                const Icon = table.icon;
                return (
                  <NeoWindowCard
                    key={table.title}
                    windowTitle={table.title.toUpperCase()}
                    windowTag={table.players}
                    accent={table.accent}
                    actionLabel="Sit & Play →"
                    onAction={() => {
                      sounds.playClick();
                      setActiveTable(table.title);
                    }}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-white border-2 border-black shadow-[2px_2px_0_#000] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-black" />
                      </div>
                      <p className="text-xs font-bold text-black/90 leading-snug">{table.desc}</p>
                    </div>
                  </NeoWindowCard>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Cosmetics & Avatar Wardrobe Shop */}
      {subView === 'wardrobe' && (
        <div className="specular-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-black" />
              <h2 className="font-display font-black text-3xl text-black uppercase">Avatar Cosmetics Store</h2>
            </div>
            <div className="font-anime font-black text-sm text-black bg-[#ffd400] border-2 border-black px-3 py-1 rounded-full flex items-center gap-1 font-mono-code">
              <Coins className="w-4 h-4 text-black" />
              {currentUser.coin_balance} Coins
            </div>
          </div>
          <p className="text-xs text-slate-700 font-semibold leading-relaxed">
            Spend earned Coins on custom anime hairstyles, cyber jackets, and toon aura shades. Equipped items appear immediately on your 3D avatar!
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {cosmetics.map((item) => {
              const isEquipped =
                (item.type === 'color' && currentUser.avatar_color === item.value) ||
                (item.type === 'jacket' && currentUser.equipped_jacket === item.value) ||
                (item.type === 'hair' && currentUser.equipped_hair === item.value);

              return (
                <div key={item.id} className="p-3.5 bg-[#f4f4f0] border-2 border-black rounded-xl flex items-center justify-between">
                  <div>
                    <div className="font-anime font-black text-xs text-black">{item.name}</div>
                    <div className="text-[10px] text-slate-700 font-semibold mt-0.5">{item.preview}</div>
                    <div className="text-xs font-black text-black mt-1 font-mono-code">
                      {item.price === 0 ? 'Free Starter' : `${item.price} 🪙`}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      sounds.playCoin();
                      buyAndEquipCosmetic(item);
                    }}
                    disabled={isEquipped}
                    className={`px-3 py-1.5 rounded-lg text-xs font-anime font-black border-2 border-black transition-all ${
                      isEquipped
                        ? 'bg-[#9eff00] text-black'
                        : item.isUnlocked
                        ? 'bg-[#1ac2ff] text-black hover:bg-[#4ade80] shadow-[2px_2px_0_#000] cursor-pointer'
                        : 'bg-[#ffd400] text-black hover:bg-[#ff66a3] shadow-[2px_2px_0_#000] cursor-pointer'
                    }`}
                  >
                    {isEquipped ? 'Equipped' : item.isUnlocked ? 'Equip' : 'Unlock'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subView === 'wars' && <DepartmentWars />}
      {subView === 'trust' && <TrustScoreCard />}

      {/* Interactive Playable Game Modal */}
      {activeTable && (
        <Suspense fallback={null}>
          <PlayableGameModal
            tableName={activeTable}
            roomCode={roomCode}
            onClose={() => setActiveTable(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
